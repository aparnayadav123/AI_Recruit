package com.recruitai.agent.exception;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.support.MissingServletRequestPartException;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

@ControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger logger = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    // Handle Validation Errors
    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Object> handleValidationExceptions(MethodArgumentNotValidException ex) {
        Map<String, String> errors = new HashMap<>();
        String firstErrorMsg = null;
        for (org.springframework.validation.ObjectError error : ex.getBindingResult().getAllErrors()) {
            String fieldName = error instanceof FieldError ? ((FieldError) error).getField() : error.getObjectName();
            String errorMessage = error.getDefaultMessage();
            errors.put(fieldName, errorMessage);
            if (firstErrorMsg == null) {
                firstErrorMsg = errorMessage;
            }
        }
        logger.warn("Validation failed: {}", errors);
        return new ResponseEntity<>(createErrorResponse(firstErrorMsg != null ? firstErrorMsg : "Validation Failed", errors), HttpStatus.BAD_REQUEST);
    }

    // Handle Malformed / Unreadable JSON Request Body (400)
    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Object> handleHttpMessageNotReadable(HttpMessageNotReadableException ex) {
        logger.warn("Malformed or unreadable request body: {}", ex.getMessage());
        return new ResponseEntity<>(
                createErrorResponse("Invalid JSON format or malformed request body.", null),
                HttpStatus.BAD_REQUEST);
    }

    // Handle Missing Request Parameters (400)
    @ExceptionHandler(MissingServletRequestParameterException.class)
    public ResponseEntity<Object> handleMissingParams(MissingServletRequestParameterException ex) {
        logger.warn("Missing request parameter: {}", ex.getParameterName());
        return new ResponseEntity<>(
                createErrorResponse("Missing required request parameter: " + ex.getParameterName(), null),
                HttpStatus.BAD_REQUEST);
    }

    // Handle Missing Multipart Upload Part (400)
    @ExceptionHandler(MissingServletRequestPartException.class)
    public ResponseEntity<Object> handleMissingPart(MissingServletRequestPartException ex) {
        logger.warn("Missing request part: {}", ex.getRequestPartName());
        return new ResponseEntity<>(
                createErrorResponse("Missing required upload part: " + ex.getRequestPartName(), null),
                HttpStatus.BAD_REQUEST);
    }

    // Handle Parameter Type Mismatch (400)
    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ResponseEntity<Object> handleTypeMismatch(MethodArgumentTypeMismatchException ex) {
        logger.warn("Invalid parameter value for '{}': {}", ex.getName(), ex.getMessage());
        return new ResponseEntity<>(
                createErrorResponse("Invalid parameter value for: " + ex.getName(), null),
                HttpStatus.BAD_REQUEST);
    }

    // Handle Unsupported HTTP Method (405)
    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    public ResponseEntity<Object> handleMethodNotSupported(HttpRequestMethodNotSupportedException ex) {
        logger.warn("HTTP method not supported: {}", ex.getMethod());
        return new ResponseEntity<>(
                createErrorResponse("HTTP method not supported for this endpoint.", null),
                HttpStatus.METHOD_NOT_ALLOWED);
    }

    // Handle Unsupported Media Type (415)
    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    public ResponseEntity<Object> handleMediaTypeNotSupported(HttpMediaTypeNotSupportedException ex) {
        logger.warn("Unsupported media type: {}", ex.getContentType());
        return new ResponseEntity<>(
                createErrorResponse("Unsupported media type.", null),
                HttpStatus.UNSUPPORTED_MEDIA_TYPE);
    }

    // Handle Access Denied (403)
    @ExceptionHandler(AccessDeniedException.class)
    public ResponseEntity<Object> handleAccessDenied(AccessDeniedException ex) {
        logger.warn("Access denied: {}", ex.getMessage());
        return new ResponseEntity<>(createErrorResponse("Access denied.", null), HttpStatus.FORBIDDEN);
    }

    // Handle Resource Not Found (if custom exception exists, otherwise general
    // fallback)
    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Object> handleIllegalArgument(IllegalArgumentException ex) {
        logger.warn("Illegal argument: {}", ex.getMessage());
        return new ResponseEntity<>(createErrorResponse(ex.getMessage(), null), HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(IllegalStateException.class)
    public ResponseEntity<Object> handleIllegalState(IllegalStateException ex) {
        logger.warn("Illegal state: {}", ex.getMessage());
        return new ResponseEntity<>(createErrorResponse(ex.getMessage(), null), HttpStatus.BAD_REQUEST);
    }

    @ExceptionHandler(ResourceNotFoundException.class)
    public ResponseEntity<Object> handleNotFound(ResourceNotFoundException ex) {
        logger.warn("Resource not found: {}", ex.getMessage());
        return new ResponseEntity<>(createErrorResponse(ex.getMessage(), null), HttpStatus.NOT_FOUND);
    }

    @ExceptionHandler(DuplicateResourceException.class)
    public ResponseEntity<Object> handleDuplicate(DuplicateResourceException ex) {
        logger.warn("Duplicate resource: {}", ex.getMessage());
        return new ResponseEntity<>(createErrorResponse(ex.getMessage(), null), HttpStatus.CONFLICT);
    }

    @ExceptionHandler(org.springframework.web.multipart.MaxUploadSizeExceededException.class)
    public ResponseEntity<Object> handleMaxSizeException(org.springframework.web.multipart.MaxUploadSizeExceededException ex) {
        logger.warn("Max upload size exceeded: {}", ex.getMessage());
        return new ResponseEntity<>(createErrorResponse("File size exceeds the 10MB limit.", null), HttpStatus.PAYLOAD_TOO_LARGE);
    }

    @ExceptionHandler(org.springframework.web.servlet.resource.NoResourceFoundException.class)
    public ResponseEntity<Object> handleNoResourceFound(org.springframework.web.servlet.resource.NoResourceFoundException ex) {
        logger.warn("Route or resource not found: {}", ex.getMessage());
        return new ResponseEntity<>(createErrorResponse("Resource not found: " + ex.getResourcePath(), null), HttpStatus.NOT_FOUND);
    }

    // Handle Everything Else (500)
    @ExceptionHandler(Exception.class)
    public ResponseEntity<Object> handleGlobalException(Exception ex, WebRequest request) {
        logger.error("Unhandled exception occurred", ex);
        return new ResponseEntity<>(createErrorResponse("An internal server error occurred. Please try again later.", null),
                HttpStatus.INTERNAL_SERVER_ERROR);
    }

    private Map<String, Object> createErrorResponse(String message, Object details) {
        Map<String, Object> body = new HashMap<>();
        body.put("timestamp", LocalDateTime.now());
        body.put("message", message);
        body.put("status", "error");
        if (details != null) {
            body.put("details", details);
        }
        return body;
    }
}
