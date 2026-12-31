using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Win32;

namespace EyeballEats;

static class Program
{
    /// <summary>Where the meals, the settings and the browser profile live. "--data folder" moves it, for tests.</summary>
    public static string Folder = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "EyeballEats");

    [STAThread]
    static void Main(string[] args)
    {
        int at = Array.IndexOf(args, "--data");
        if (at >= 0 && at + 1 < args.Length) Folder = Path.GetFullPath(args[at + 1]);
        string id = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(Folder.ToLowerInvariant())))[..16];

        // A second start opens the panel of the first one, and "--quit" closes it so a build can replace the exe
        using var show = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\EyeballEats.show." + id);
        using var quit = new EventWaitHandle(false, EventResetMode.AutoReset, @"Local\EyeballEats.quit." + id);
        using var one = new Mutex(true, @"Local\EyeballEats." + id, out bool first);
        if (args.Contains("--quit"))
        {
            if (first) return;
            quit.Set();
            try { one.WaitOne(8000); } catch (AbandonedMutexException) { }
            return;
        }
        if (!first) { show.Set(); return; }

        Directory.CreateDirectory(Folder);
        ApplicationConfiguration.Initialize();
        using var shell = new Shell(quiet: args.Contains("--quiet"));
        var ui = SynchronizationContext.Current ?? new WindowsFormsSynchronizationContext();
        ThreadPool.RegisterWaitForSingleObject(show, (_, _) => ui.Post(_ => shell.Open(), null), null, -1, false);
        ThreadPool.RegisterWaitForSingleObject(quit, (_, _) => ui.Post(_ => shell.Quit(), null), null, -1, true);
        Application.Run(shell);
        one.ReleaseMutex();
    }
}

/// <summary>A usual meal: its time in minutes after midnight, and whether it was logged.</summary>
record Slot(string Name, int Time, bool Eaten);

/// <summary>
/// What the page leaves for the tab: the protein of one day and its usual meals. On any other day nothing has been eaten yet,
/// so a new day starts at zero before the page has run.
/// </summary>
record Brief(string Day, int Protein, int Goal, Slot[] Slots)
{
    // Both as in logic.js: full marks for the time, and as far as a meal still belongs to its usual time
    const int Grace = 45, Reach = 150;

    static bool Same(string day) => day == DateTime.Now.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);

    /// <summary>Grams of protein still to eat, or 0 when the goal is reached or not known.</summary>
    public int Left => Math.Max(0, Goal - (Same(Day) ? Protein : 0));

    /// <summary>The usual meal that is not logged although its time went by, or null.</summary>
    public string? Late
    {
        get
        {
            int minute = DateTime.Now.Hour * 60 + DateTime.Now.Minute;
            bool same = Same(Day);
            return Slots.FirstOrDefault(s => !(same && s.Eaten) && minute - s.Time is > Grace and <= Reach)?.Name;
        }
    }

    public static Brief? Read(string json)
    {
        try
        {
            var d = JsonDocument.Parse(json).RootElement;
            var goal = d.GetProperty("goal");
            return new Brief(d.GetProperty("day").GetString()!, d.GetProperty("protein").GetInt32(), goal.ValueKind == JsonValueKind.Number ? goal.GetInt32() : 0,
                d.GetProperty("slots").EnumerateArray().Select(s => new Slot(s.GetProperty("name").GetString()!, s.GetProperty("time").GetInt32(), s.GetProperty("eaten").GetBoolean())).ToArray());
        }
        catch (Exception e) when (e is JsonException or KeyNotFoundException or InvalidOperationException or FormatException) { return null; }
    }
}

/// <summary>The settings of this PC. The link's secret is encrypted for this Windows account.</summary>
class Settings
{
    /// <summary>The tab shows while the page is folded away. It kept the name of the bubble it once was.</summary>
    public bool Bubble { get; set; } = true;
    public string Corner { get; set; } = "BottomRight";
    public int PadX { get; set; } = 12;
    /// <summary>Two tabs above the taskbar, so it starts clear of its siblings in the same corner.</summary>
    public int PadY { get; set; } = 84;
    public int FreeLeft { get; set; }
    public int FreeBottom { get; set; }

    public static readonly Dictionary<string, string> Corners = new()
    {
        ["BottomLeft"] = "Bottom left corner", ["BottomRight"] = "Bottom right corner", ["TopLeft"] = "Top left corner", ["TopRight"] = "Top right corner", ["Free"] = "Free",
    };
    public string? Screen { get; set; }
    public string? Sealed { get; set; }
    /// <summary>Only set when it is not the one LaunchWick uses.</summary>
    public string? RelayHost { get; set; }

    static string File_ => Path.Combine(Program.Folder, "settings.json");

    public static Settings Load()
    {
        try { return JsonSerializer.Deserialize<Settings>(File.ReadAllText(File_)) ?? new(); }
        catch (Exception e) when (e is IOException or JsonException) { return new(); }
    }

    public void Save()
    {
        try
        {
            File.WriteAllText(File_ + ".new", JsonSerializer.Serialize(this));
            File.Move(File_ + ".new", File_, true);
        }
        catch (IOException) { }
    }

    public string GetLink()
    {
        try { return Sealed == null ? "" : Encoding.UTF8.GetString(ProtectedData.Unprotect(Convert.FromBase64String(Sealed), null, DataProtectionScope.CurrentUser)); }
        catch (CryptographicException) { return ""; }
    }

    public void SetLink(string link)
    {
        Sealed = link == "" ? null : Convert.ToBase64String(ProtectedData.Protect(Encoding.UTF8.GetBytes(link), null, DataProtectionScope.CurrentUser));
        Save();
    }

    /// <summary>The relay LaunchWick set up on this PC. It only passes on messages it cannot read.</summary>
    public string Relay()
    {
        if (!string.IsNullOrEmpty(RelayHost)) return RelayHost;
        try
        {
            string file = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Launchwick", "state.json");
            return JsonDocument.Parse(File.ReadAllText(file)).RootElement.TryGetProperty("relayHost", out var host) ? host.GetString() ?? "" : "";
        }
        catch (Exception e) when (e is IOException or JsonException or UnauthorizedAccessException) { return ""; }
    }
}

static class Startup
{
    const string Key = @"Software\Microsoft\Windows\CurrentVersion\Run";

    public static bool On
    {
        get { using var k = Registry.CurrentUser.OpenSubKey(Key); return k?.GetValue("EyeballEats") != null; }
        set
        {
            using var k = Registry.CurrentUser.CreateSubKey(Key);
            if (value) k.SetValue("EyeballEats", $"\"{Environment.ProcessPath}\" --quiet"); else k.DeleteValue("EyeballEats", false);
        }
    }
}

/// <summary>Holds the tray icon and the folding window together.</summary>
class Shell : ApplicationContext
{
    public readonly Settings Settings = Settings.Load();
    readonly NotifyIcon tray;
    readonly Panel panel;

    public Shell(bool quiet)
    {
        panel = new Panel(this);
        tray = new NotifyIcon { Icon = AppIcon(), Text = "EyeballEats", Visible = true, ContextMenuStrip = Menu() };
        tray.MouseClick += (_, e) => { if (e.Button == MouseButtons.Left) Toggle(); };
        panel.Start();
        if (Settings.Bubble && !Hub.Here) panel.Show();
        if (!quiet) Open();
    }

    public static Icon AppIcon() => new(typeof(Shell).Assembly.GetManifestResourceStream("app.ico")!);

    public ContextMenuStrip Menu()
    {
        var menu = new ContextMenuStrip();
        menu.Items.Add("Open EyeballEats", null, (_, _) => Open());
        var show = menu.Items.Add("Tab", null, (_, _) => SetBubble(!Settings.Bubble));
        var place = new ToolStripMenuItem("Position");
        foreach (var (key, name) in Settings.Corners) place.DropDownItems.Add(name, null, (_, _) => panel.MoveTo(key, Settings.PadX, Settings.PadY)).Tag = key;
        menu.Items.Add(place);
        menu.Items.Add("Settings", null, (_, _) => panel.ShowSettings());
        menu.Items.Add("Quit", null, (_, _) => Quit());
        menu.Opening += (_, _) =>
        {
            ((ToolStripMenuItem)show).Checked = Settings.Bubble;
            foreach (ToolStripMenuItem item in place.DropDownItems) item.Checked = (string?)item.Tag == Settings.Corner;
        };
        return menu;
    }

    /// <summary>Inside the hub when it runs, otherwise in its own window.</summary>
    public void Open() { if (!Hub.Ask(panel)) panel.Unfold(); }

    public void Toggle() { if (panel.Unfolded) panel.Fold(); else Open(); }

    public void SetBubble(bool on)
    {
        Settings.Bubble = on;
        Settings.Save();
        if (!panel.Unfolded) panel.Fold();
        panel.Tell();
    }

    public void SetBrief(Brief? brief) => panel.Set(brief);

    public void Quit()
    {
        tray.Visible = false;
        panel.Dispose();
        ExitThread();
    }
}
