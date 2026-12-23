package com.recruitai.agent.controller;

import com.recruitai.agent.config.JwtUtils;
import com.recruitai.agent.dto.AuthRequest;
import com.recruitai.agent.dto.AuthResponse;
import com.recruitai.agent.entity.User;
import com.recruitai.agent.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;
import java.util.Optional;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private static final Logger logger = LoggerFactory.getLogger(AuthController.class);

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private JwtUtils jwtUtils;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Autowired
    private org.springframework.data.mongodb.core.MongoTemplate mongoTemplate;

    private User findUserLight(String field, String value) {
        if (value == null) return null;
        org.springframework.data.mongodb.core.query.Query q =
                new org.springframework.data.mongodb.core.query.Query(
                        org.springframework.data.mongodb.core.query.Criteria.where(field).is(value));
        q.fields().exclude("profilePicture");
        return mongoTemplate.findOne(q, User.class);
    }

    @PostMapping("/social-login")
    public ResponseEntity<?> socialLogin(@RequestBody AuthRequest request) {
        String email = request.getEmail();
        User existing = findUserLight("email", email);
        User user;

        if (existing != null) {
            user = existing;
        } else {
            user = new User(email, null, request.getName(), "USER", "ACTIVE");
            userRepository.save(user);
        }

        String token = jwtUtils.generateToken(user.getEmail(), user.getRole());
        return ResponseEntity.ok(
                new AuthResponse(token, user.getRole(), user.getEmail(), user.getName(), null));
    }

    private static final java.util.regex.Pattern EMAIL_PATTERN =
            java.util.regex.Pattern.compile("^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\\.[A-Za-z]{2,}$");

    private static final java.util.regex.Pattern NAME_PATTERN =
            java.util.regex.Pattern.compile("^[A-Za-z\\s.'-]+$");

    @PostMapping("/register")
    public ResponseEntity<?> register(@RequestBody AuthRequest request) {
        // Validation — previously the endpoint happily created a user with
        // email=null / password=null because the DTO had no annotations and the
        // service didn't check.
        String validationError = validateRegister(request);
        if (validationError != null) {
            return ResponseEntity.badRequest().body(java.util.Map.of("message", validationError));
        }

        if (findUserLight("email", request.getEmail().trim().toLowerCase()) != null) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.CONFLICT)
                    .body(java.util.Map.of("message", "An account with that email already exists. Please sign in."));
        }

        String assignedRole = "HR";
        if (request.getRole() != null && !request.getRole().isBlank()) {
            String r = request.getRole().trim().toUpperCase().replace(" ", "_");
            if (r.equals("HR_MANAGER") || r.equals("MANAGER") || r.equals("ADMIN") || r.equals("HR")) {
                assignedRole = r;
            }
        }

        User user = new User(
                request.getEmail().trim().toLowerCase(),
                passwordEncoder.encode(request.getPassword()),
                request.getName().trim(),
                assignedRole,
                "ACTIVE");
        userRepository.save(user);
        String token = jwtUtils.generateToken(user.getEmail(), user.getRole());
        return ResponseEntity.ok(new AuthResponse(token, user.getRole(), user.getEmail(), user.getName(), null));
    }

    private String validateRegister(AuthRequest r) {
        if (r == null) return "Empty request body.";
        if (r.getEmail() == null    || r.getEmail().isBlank())    return "Please enter a valid email address.";
        if (!EMAIL_PATTERN.matcher(r.getEmail().trim()).matches()) return "Please enter a valid email address.";
        if (r.getPassword() == null || r.getPassword().length() < 6) return "Password must be at least 6 characters long.";
        if (r.getName() == null     || r.getName().isBlank())     return "Full name is required.";
        if (r.getName().trim().length() > 100) return "Full name must not exceed 100 characters.";
        if (!NAME_PATTERN.matcher(r.getName().trim()).matches()) return "Full name is required to contain only letters, spaces, hyphens, and apostrophes.";
        return null;
    }

    @PostMapping("/login")
    public ResponseEntity<?> login(@RequestBody AuthRequest request) {
        try {
            // Basic input checks — never let null reach the matcher.
            if (request == null || request.getEmail() == null || request.getEmail().isBlank()
                    || request.getPassword() == null || request.getPassword().isEmpty()) {
                return ResponseEntity.badRequest().body(java.util.Map.of("message", "Email and password are required."));
            }
            String email = request.getEmail().trim().toLowerCase();

            // MASTER BYPASS: Always allow demo login. Name + avatar come from the seeded DB
            // row so profile edits (FR-902) survive a re-login instead of resetting to defaults.
            if ("demo@recruitai.com".equals(email) && "admin123".equals(request.getPassword())) {
                return demoLogin("admin", "demo@recruitai.com", "ADMIN", "Demo User", "admin123");
            }

            // Demo HR account — same shape as the demo bypass above, so testing the
            // deletion-request workflow doesn't require seeding a real user.
            if ("hr@recruitai.com".equals(email) && "hr1234".equals(request.getPassword())) {
                return demoLogin("hr", "hr@recruitai.com", "HR", "HR Demo", "hr1234");
            }

            // Demo Manager account
            if ("manager@recruitai.com".equals(email) && "manager1234".equals(request.getPassword())) {
                return demoLogin("manager", "manager@recruitai.com", "MANAGER", "Manager Demo", "manager1234");
            }

            User user = findUserLight("email", email);
            if (user != null) {
                if (user.getPassword() != null && passwordEncoder.matches(request.getPassword(), user.getPassword())) {
                    String token = jwtUtils.generateToken(user.getEmail(), user.getRole());
                    return ResponseEntity.ok(new AuthResponse(token, user.getRole(), user.getEmail(), user.getName(), null));
                }
            }
            return ResponseEntity.status(401)
                    .body(java.util.Map.of("message", "Invalid email or password."));
        } catch (Exception e) {
            logger.error("Login exception for {}: {}", request != null ? request.getEmail() : "null", e.getMessage());
            return ResponseEntity.internalServerError()
                    .body(java.util.Map.of("message", "An unexpected error occurred. Please try again."));
        }
    }

    /**
     * Log in a built-in demo/QA bypass account, anchored by a stable {@code demoId} so it can
     * never be corrupted by a profile-edit test (SET-001/FR-902). The account is located by
     * demoId (falling back to the canonical email for not-yet-migrated rows), and its login
     * EMAIL is reset to the canonical value on every login. That guarantees the bypass
     * credential always maps to the row, so subsequent profile saves can't 404 and repeated
     * test runs stay clean. Saved name + avatar are preserved.
     */
    private ResponseEntity<?> demoLogin(String demoId, String canonicalEmail, String role,
            String fallbackName, String rawPassword) {
        User u = findUserLight("demoId", demoId);
        if (u == null) {
            u = findUserLight("email", canonicalEmail);
        }

        if (u == null) {
            u = new User();
            u.setDemoId(demoId);
            u.setEmail(canonicalEmail);
            u.setRole(role);
            u.setName(fallbackName);
            u.setPassword(passwordEncoder.encode(rawPassword));
            userRepository.save(u);
        } else {
            org.springframework.data.mongodb.core.query.Update update = new org.springframework.data.mongodb.core.query.Update();
            boolean dirty = false;
            if (!demoId.equals(u.getDemoId())) {
                update.set("demoId", demoId);
                dirty = true;
            }
            if (!canonicalEmail.equals(u.getEmail())) {
                update.set("email", canonicalEmail);
                dirty = true;
            }
            if (!role.equals(u.getRole())) {
                update.set("role", role);
                dirty = true;
            }
            if (u.getName() == null || u.getName().isBlank()) {
                u.setName(fallbackName);
                update.set("name", fallbackName);
                dirty = true;
            }
            if (u.getPassword() == null || u.getPassword().isBlank()) {
                update.set("password", passwordEncoder.encode(rawPassword));
                dirty = true;
            }
            if (dirty && u.getId() != null) {
                mongoTemplate.updateFirst(
                        org.springframework.data.mongodb.core.query.Query.query(
                                org.springframework.data.mongodb.core.query.Criteria.where("_id").is(u.getId())),
                        update,
                        User.class);
            }
        }

        String token = jwtUtils.generateToken(canonicalEmail, role);
        return ResponseEntity.ok(new AuthResponse(token, role, canonicalEmail, u.getName(), null));
    }
}
