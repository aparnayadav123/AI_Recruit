package com.recruitai.agent.validation;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Enforces Indian Rupee salary formats on Job payloads while keeping null optional.
 */
public class RupeeSalaryValidator implements ConstraintValidator<ValidRupeeSalary, String> {

    private static final Pattern SALARY_PATTERN = Pattern.compile(
            "^\\s*(?:₹|rs\\.?|inr)?\\s*(\\d+(?:,\\d+)*(?:\\.\\d+)?)\\s*(crores?|cr|lakhs?|lacs?|lac|lpa|l)?\\s*"
                    + "(?:(?:[-–—]+|\\bto\\b)\\s*(?:₹|rs\\.?|inr)?\\s*(\\d+(?:,\\d+)*(?:\\.\\d+)?)\\s*(crores?|cr|lakhs?|lacs?|lac|lpa|l)?\\s*)?"
                    + "(?:inr|lpa|per\\s+annum|p\\.a\\.?)?\\s*$",
            Pattern.CASE_INSENSITIVE);

    @Override
    public boolean isValid(String raw, ConstraintValidatorContext context) {
        if (raw == null) {
            return true;
        }
        String trimmed = raw.trim();
        if (trimmed.isEmpty()) {
            return false;
        }

        Matcher matcher = SALARY_PATTERN.matcher(trimmed);
        if (!matcher.matches()) {
            return false;
        }

        try {
            double num1 = Double.parseDouble(matcher.group(1).replace(",", ""));
            String unit1 = matcher.group(2) == null ? "" : matcher.group(2).toLowerCase(Locale.ROOT);
            if (num1 <= 0) {
                return false;
            }

            if (matcher.group(3) != null) {
                double num2 = Double.parseDouble(matcher.group(3).replace(",", ""));
                String unit2 = matcher.group(4) == null ? "" : matcher.group(4).toLowerCase(Locale.ROOT);
                if (num2 <= 0) {
                    return false;
                }

                double scale2 = unitScale(unit2);
                double scale1 = (unit1.isEmpty() && !unit2.isEmpty() && num1 < 1000)
                        ? scale2
                        : unitScale(unit1);

                return (num1 * scale1) <= (num2 * scale2);
            }

            return true;
        } catch (NumberFormatException e) {
            return false;
        }
    }

    private static double unitScale(String unit) {
        if (unit.startsWith("cr")) {
            return 10_000_000.0;
        }
        if (unit.startsWith("l")) {
            return 100_000.0;
        }
        return 1.0;
    }
}
