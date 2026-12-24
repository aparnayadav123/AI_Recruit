package com.recruitai.agent.entity;

import com.fasterxml.jackson.core.JsonParser;
import com.fasterxml.jackson.databind.DeserializationContext;
import com.fasterxml.jackson.databind.JsonDeserializer;
import com.fasterxml.jackson.databind.exc.InvalidFormatException;

import java.io.IOException;
import java.time.LocalDateTime;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;

/**
 * Accepts standard ISO-8601 LocalDateTime strings (with or without seconds/millis),
 * offset/UTC ISO timestamps ("...Z", "...+05:30" normalized to server wall-clock),
 * and "yyyy-MM-dd HH:mm[:ss]". Rejects unparseable non-blank strings as 400 Bad Request.
 */
public class FlexibleLocalDateTimeDeserializer extends JsonDeserializer<LocalDateTime> {

    private static final DateTimeFormatter SPACE_WITH_SEC = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final DateTimeFormatter SPACE_NO_SEC = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

    @Override
    public LocalDateTime deserialize(JsonParser p, DeserializationContext ctx) throws IOException {
        String raw = p.getValueAsString();
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String s = raw.trim();

        try {
            return OffsetDateTime.parse(s)
                    .atZoneSameInstant(ZoneId.systemDefault())
                    .toLocalDateTime();
        } catch (DateTimeParseException ignored) {
        }

        try {
            return LocalDateTime.parse(s);
        } catch (DateTimeParseException ignored) {
        }

        for (DateTimeFormatter fmt : new DateTimeFormatter[]{SPACE_WITH_SEC, SPACE_NO_SEC}) {
            try {
                return LocalDateTime.parse(s, fmt);
            } catch (DateTimeParseException ignored) {
            }
        }

        throw InvalidFormatException.from(p, "Invalid date-time format: " + s, s, LocalDateTime.class);
    }
}
