package com.antreaskouloumis.eyeballeats

import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

/**
 * What the page left behind for the bubble and the reminders: the protein of one day and its usual meals.
 * On any other day nothing has been eaten yet, so a new day starts at zero before the page has run.
 */
class Brief(private val day: String, private val eaten: Int, private val goal: Int, val slots: List<Slot>) {
    /** A usual meal, [time] in minutes after midnight. */
    class Slot(val name: String, val time: Int, private val logged: Boolean) {
        fun eaten(sameDay: Boolean) = sameDay && logged
    }

    private fun sameDay(date: LocalDate) = day == date.toString()

    /** Grams of protein still to eat, or 0 when the goal is reached or not known. */
    fun left(date: LocalDate) = maxOf(0, goal - if (sameDay(date)) eaten else 0)

    fun open(date: LocalDate) = slots.filter { !it.eaten(sameDay(date)) }

    /** A usual meal is not logged, and its time went by longer ago than the score forgives, but not so long that it is lost. */
    fun late(now: ZonedDateTime): Boolean {
        val minute = now.hour * 60 + now.minute
        return open(now.toLocalDate()).any { minute - it.time in GRACE + 1..REACH }
    }

    companion object {
        /** Both as in logic.js: full marks for the time, and as far as a meal still belongs to its usual time. */
        const val GRACE = 45
        const val REACH = 150

        fun read(text: String): Brief {
            val json = JSONObject(text)
            val list = json.getJSONArray("slots")
            return Brief(
                json.getString("day"), json.optInt("protein"), json.optInt("goal"),
                List(list.length()) { i -> list.getJSONObject(i).let { Slot(it.getString("name"), it.getInt("time"), it.optBoolean("eaten")) } }
            )
        }

        fun time(at: Long): ZonedDateTime = Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault())
    }
}
