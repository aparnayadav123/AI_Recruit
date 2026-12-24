package com.recruitai.agent.validation;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Validates that an optional job salary string uses Indian Rupee formatting
 * (e.g. "₹5L - ₹10L", "5L to 10L", "500000 - 1000000 INR") and rejects
 * non-rupee currencies, shorthand like "80k", degenerate values, or reversed ranges.
 */
@Documented
@Constraint(validatedBy = RupeeSalaryValidator.class)
@Target({ ElementType.FIELD, ElementType.PARAMETER })
@Retention(RetentionPolicy.RUNTIME)
public @interface ValidRupeeSalary {
    String message() default "Salary must be in rupees (e.g. ₹5L - ₹10L)";
    Class<?>[] groups() default {};
    Class<? extends Payload>[] payload() default {};
}
