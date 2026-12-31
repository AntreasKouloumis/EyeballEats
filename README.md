<p align="center"><img src=".github/icon.png" width="96" alt="EyeballEats"></p>

# EyeballEats

**Eat with your eyes, track with your gut.**

You are the mad scientist who invented a cybernetic eye that reads calories and protein from a plate, and your own judgement trains it. EyeballEats is a loose food tracker. Say what is on your plate, guess its calories and protein, let the eye show its reading, and see whether you ate at your usual times, in your usual amounts, with enough protein, and above or below maintenance.

The page works in a browser: open `index.html`.

## How it counts

- Every food has a normal portion, and a plate holds up to 500 g. A small meal is 0.7 of that, a big one 1.4.
- Shares are percent of the weight on the plate: 30% chicken, 50% rice and 20% broccoli on 500 g is about 610 calories and 56 g of protein.
- Maintenance comes from the Mifflin-St Jeor formula times a factor for ordinary daily life. Walks are added on top.
- The day ends in a band, for example "about 200 under". Within 10% counts as on target.
- A meal scores up to 100 against your own usual meal: 40 for protein, 35 for the amount and 25 for the time. Too little costs as much as too much.

All food values are rounded guesses. This is no medical advice.

## Eat

- The first start asks for weight, height and year of birth, the usual meal times and the usual foods. All of it can be changed in the settings.
- Type what you ate, or tap **Pick**. The foods lie on a plate: pull the borders between them to set the shares, choose a size, and tap **Eat**.
- Foods stand in four quadrants. Pull one sideways and the screen splits into four corners, to drop it where it belongs.
- A word the app does not know asks for its corner once, and starts with values that are usual there.
- A usual meal is one tap: the buttons above the text field repeat it.
- The plate is the yolk of a fried egg, with a scorch mark for every 5%. It bites when you eat, then a gauge shows the score with its three parts. Any touch sends the score away and still counts.
- **Undo** shows for six seconds after every change.

## The lab

- Every food has a power, and foods that meet in the flask react. There are 71 listed reactions: 30 fizz, 28 rare and 13 mythic.
- **Lab book** shows the ones you have found and what the others need. It is worked out from the stored meals, so meals older than a year leave it.
- A reaction never changes the score, the calories or the day.
- The flask holds three eggs with eyes, and one more for every ten reactions found, up to seven.

## The eye

- After **Eat** you guess calories and protein, and only then the eye shows what it read. **Skip** leaves the guess out.
- Each of the two guesses pays 5 nutrients within 10%, 3 within 20% and 1 within 35%. Guesses in a row within 20% multiply the pay, up to 5 times.
- Enter the grams from a kitchen scale and the plate pays 10 more.
- Ten guesses in a row within 20% calibrate a food for 50 nutrients. From then on a plate of calibrated foods needs one tap and pays 3.
- Accuracy is 100% minus your average miss over the last 30 plates. It moves your invention from Prototype to Lab trial (60%), Human trial (70%), Approved (80%) and Commercial implant (85%, with all usual foods calibrated). If it falls below its stage, your invention is recalled by one.
- Pay, streak and stage depend on the guess alone. Eating more, less or badly never changes them. An undo takes the nutrients back.
- The jar holds the eyes of today. Tap it and they jump.

## The Mad Scientist

Tap the scientist at the top for the streak, the year, the wardrobe and the achievements.

- **Daily goal:** guess every usual meal, or tap **Not eaten** for one you skipped. Every day you reach it, your streak grows by one.
- **Blink:** a freeze for 150 nutrients. It covers a missed day by itself, or you set it ahead for a holiday. You start with one, every tenth streak day adds one, and you can hold three.
- **Streak rewards:** 10 days bring the Brass Goggles, 100 the Golden Iris, 365 the Coat of Many Eyes and 1,000 the Third Eye. Nothing buys them.
- **Wardrobe:** irises, lab coats, hair and gadgets.
- **Achievements:** four, each with nutrients and one thing to wear.

## The rack

- Tap the test tubes beside the jar. Four weeks stand there, one tube for each day, with today first.
- The better the day, the fuller its tube. A dashed tube is a day without a meal.
- Tap a tube or pull along the rack to read each day. **Older** goes back up to a year.

## Say it

- "Chicken, rice, broccoli" is a meal in normal portions.
- "30% chicken, 50% rice, 20% something else" sets the shares.
- "Big", "small", "at one" and "an hour ago" work too, and "no wait" starts over.
- "I walked for 30 minutes" adds a walk.

## Android app

- Hold the bubble and say what you ate over any app, tap it for your day, or drag it onto the cross to turn it off. After **Eat** the sheet closes by itself.
- The bubble shows the grams of protein left today. It gets a red ring and beats once a minute while a usual meal is more than 45 minutes late.
- A reminder comes at each usual meal that is not logged yet.
- It needs Android 12 or newer to dictate, with a speech recognizer that works offline. Android downloads English once.
- It uses the internet only to reach a connected PC.

To build it, install [Android Studio](https://developer.android.com/studio) and run `android\build.bat`. It leaves `EyeballEats.apk` in this folder, signed with your PC's debug key.

## Windows app

- A small tab in a corner of the screen shows the grams of protein left. It turns red while a usual meal is late. Click it to unfold the page.
- Type your meal, or hold the talk key. The recognizer that is part of Windows understands less than the one on the phone.

To build it, install the [.NET SDK](https://dotnet.microsoft.com/download) 9 or newer and run `windows\build.bat`. It leaves `EyeballEats.exe` in this folder and starts it. The app needs the .NET 9 desktop runtime and Microsoft's WebView2, which is part of Windows 11.

## Connect the PC and the phone

Choose **Pair a phone** in the settings on the PC, under **Phone app**. Then choose **Pair with PC** in the settings on the phone, under **PC**, and point the phone at the code. Changes made offline are merged once both are online at the same time. The relay between them only sees encrypted messages and stores nothing.

## Files

| File | What it holds |
|---|---|
| `foods.js` | 104 foods with calories, protein, carbs, fat and a normal portion |
| `logic.js` | Meals, shares, guesses, the stages of the eye, the usual day and merging, without any screen code |
| `game.js`, `play.js`, `doll.js` | What all VitaGrade apps share: streak, freezes, heat map, wallet and achievements, the window that shows them, and the 3D character |
| `hero.js` | The Mad Scientist, the wardrobe and the achievements |
| `speech.js` | Turns what was said into foods, with plain rules |
| `app.js` | Today, the first start, the settings and the link to the apps |
| `gl.js` | The WebGL renderer: shapes, materials and the eye |
| `lab.js` | The kitchen with the flask, painted into the same WebGL context |
| `powers.js` | The food powers, the reactions and the score words, without any screen code |
| `kitchen.js` | The reaction card and the lab book |
| `holo.js` | The 3D scene: the eye, the panes, the score and the jar |
| `chart.js` | The rack of the past days |
| `fx.js` | The frame loop, sparks, crumbs and stars |
| `table.js` | The plate, the quadrants and the corners |
| `forms.js` | The forms about the person, the usual day and the foods |
| `audio.js` | All sound, generated with Web Audio |
| `sync.js`, `sync.html` | The encrypted link between the PC and the phone |
| `qr.js` | Draws the code that the phone scans |
| `windows/` | The Windows app: `Panel.cs` is the tab and the page, `Ear.cs` listens, `Pane.cs` shows the settings |
| `android/` | The Android app: `Ear.kt` listens, `BubbleService.kt` is the bubble, `Nags.kt` the reminders, `Link.kt` the connection |

`node --test` runs the tests. `Source/EyeballEats.py` draws the icon in Blender.

## In the hub

[VitaGrade](https://github.com/AntreasKouloumis/VitaGrade) puts the bubbles or tabs of all its apps into one. While it is on, EyeballEats's own bubble or tab stays away and opens from the hub instead. On Windows its page then opens inside the hub's window. Hold it there to talk, the same as on the bubble. Turn the hub off and it comes back.

## License

MIT. Made by [Antreas Kouloumis](https://www.antreaskouloumis.com).
