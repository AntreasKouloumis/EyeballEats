package com.antreaskouloumis.eyeballeats

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZonedDateTime

class BriefTest {
    private val day = LocalDate.of(2026, 12, 23)
    private fun at(hour: Int, minute: Int = 0): ZonedDateTime = day.atTime(hour, minute).atZone(ZoneId.systemDefault())
    private fun ms(time: ZonedDateTime) = time.toInstant().toEpochMilli()

    // Breakfast at 9:00 is eaten, lunch at 13:00 is not
    private val brief = Brief.read("""{"day":"2026-12-23","protein":50,"goal":120,"slots":[{"name":"Breakfast","time":540,"eaten":true},{"name":"Lunch","time":780,"eaten":false}]}""")

    @Test fun aNewDayStartsAtZero() {
        assertEquals(70, brief.left(day))
        assertEquals(120, brief.left(day.plusDays(1)))
        assertEquals(1, brief.open(day).size)
        assertEquals(2, brief.open(day.plusDays(1)).size)
    }

    @Test fun aMealIsLateForAWhile() {
        assertFalse(brief.late(at(13, 45)))
        assertTrue(brief.late(at(13, 46)))
        assertTrue(brief.late(at(15, 30)))
        assertFalse(brief.late(at(15, 31)))
        // Breakfast is eaten today, and late tomorrow
        assertFalse(brief.late(at(10)))
        assertTrue(brief.late(at(10).plusDays(1)))
    }

    @Test fun remindsOnlyOfOpenMeals() {
        assertEquals(ms(at(13)), Nags.next(at(8), brief))
        assertEquals(ms(at(9).plusDays(1)), Nags.next(at(13), brief))
        assertEquals("Lunch o'clock." to "70 g of protein to go today.", Nags.words(at(13), brief))
        assertNull(Nags.words(at(9), brief))
    }

    @Test fun staysQuietWithoutAUsualDay() {
        val empty = Brief.read("""{"day":"2026-12-23","protein":0,"goal":null,"slots":[]}""")
        assertEquals(0, empty.left(day))
        assertNull(Nags.next(at(8), empty))
        assertFalse(empty.late(at(10)))
    }
}
