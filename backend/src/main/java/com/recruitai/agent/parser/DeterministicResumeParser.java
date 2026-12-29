package com.recruitai.agent.parser;

import com.recruitai.agent.parser.model.ParsedResume;
import com.recruitai.agent.validation.EmailValidator;
import com.recruitai.agent.validation.PhoneValidator;
import com.recruitai.agent.validation.ValidationResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * Deterministic Resume Parser (Primary Extraction Layer)
 * Uses strict regex and rule-based logic to extract data without hallucination.
 */
@Component
public class DeterministicResumeParser {

    private static final Logger logger = LoggerFactory.getLogger(DeterministicResumeParser.class);

    @Autowired
    private EmailValidator emailValidator;

    @Autowired
    private PhoneValidator phoneValidator;

    // Common technical skills dictionary for deterministic extraction
    private static final Set<String> CONFIRMED_SKILLS = new HashSet<>(Arrays.asList(
            "java", "python", "c", "c++", "c#", ".net", "javascript", "typescript", "react", "angular", "vue",
            "node.js", "express", "spring boot", "hibernate", "jpa", "sql", "mysql", "postgresql",
            "mongodb", "redis", "elasticsearch", "aws", "azure", "gcp", "docker", "kubernetes", "jenkins",
            "git", "maven", "gradle", "linux", "bash", "html", "css", "sass", "less", "redux", "graphql",
            "rest api", "soap", "microservices", "kafka", "rabbitmq", "hadoop", "spark", "scala", "kotlin",
            "swift", "android", "ios", "flutter", "react native", "selenium", "junit", "testng", "cucumber",
            "jira", "agile", "scrum", "devops", "ci/cd", "terraform", "ansible", "machine learning", "ai",
            "deep learning", "nlp", "tensorflow", "pytorch", "pandas", "numpy", "scikit-learn", "project management",
            "communication", "teamwork", "leadership", "problem solving", "manual testing",
            // NEW SKILLS ADDED
            "salesforce", "apex", "lightning", "visualforce", "uipath", "automation anywhere", "blue prism", "rpa",
            "figma", "adobe xd", "sketch", "invision", "wireframing", "prototyping", "ui design", "ux design",
            "sap", "abap", "hana", "erp", "crm", "oracle", "pl/sql", "dynamics 365", "powerapps", "power bi", "tableau",
            "excel", "word", "powerpoint", "mendix", "outsystems", "low-code", "no-code",
            "blockchain", "smart contracts", "solidity", "ethereum", "hyperledger",
            "iot", "embedded c", "arduino", "raspberry pi", "mqtt", "unity", "unreal engine", "c++", "blender",
            "seo", "sem", "google analytics", "content marketing", "digital marketing",
            "technical writing", "documentation", "api documentation", "white papers",
            "recruiting", "sourcing", "screening", "interviewing", "ats", "hr", "human resources"));

    public ParsedResume parse(String resumeText) {
        logger.info("Starting Deterministic Parsing");
        ParsedResume resume = new ParsedResume();

        if (resumeText == null || resumeText.trim().isEmpty()) {
            return resume;
        }

        // 1. Extract Name (Heuristic: First non-empty line usually contains name)
        extractName(resumeText, resume);

        // 2. Extract Email (Strict Regex)
        ValidationResult emailResult = emailValidator.extractAndValidate(resumeText);
        if (emailResult.isValid()) {
            resume.setEmail((String) emailResult.getValue());
        }

        // 3. Extract Phone (Strict Regex)
        ValidationResult phoneResult = phoneValidator.extractAndValidate(resumeText);
        if (phoneResult.isValid()) {
            resume.setPhone((String) phoneResult.getValue());
        }

        // 4. Extract Skills (Dictionary Match)
        List<String> foundSkills = extractSkills(resumeText);
        resume.setSkills(foundSkills);

        // 5. Extract Experience (Explicit years or Experience-section date ranges; null if unstated)
        resume.setExperience(extractExperience(resumeText));

        // 6. Extract Current Role (only if explicitly stated in resume; null if unstated)
        String currentRole = extractCurrentRole(resumeText, resume.getName());
        if (currentRole != null && !currentRole.isBlank()) {
            resume.setCurrentRole(currentRole);
        }

        // 7. Extract Education (only from explicit education entries; null if unstated)
        List<String> education = extractEducation(resumeText);
        if (!education.isEmpty()) {
            resume.setEducation(education);
        }

        // 8. Set Source (Default)
        resume.setResumeSource("Local System");

        resume.setConfidenceScore("HIGH"); // Base confidence for deterministic

        return resume;
    }

    private void extractName(String text, ParsedResume resume) {
        String[] lines = text.split("\\r?\\n");
        int checked = 0;
        for (String line : lines) {
            String trimmed = line.replaceAll("\\u00A0", " ").replaceAll("\\s+", " ").trim();
            if (trimmed.isEmpty()) continue;
            checked++;
            if (checked > 12) break;

            // Explicit "Name: John Doe" label
            Matcher labeled = Pattern.compile("^(?:full\\s+)?name\\s*[:\\-]\\s*(.+)$", Pattern.CASE_INSENSITIVE).matcher(trimmed);
            if (labeled.find()) {
                String candidate = labeled.group(1).trim();
                if (looksLikePersonName(candidate)) {
                    resume.setName(formatName(candidate));
                    return;
                }
            }

            if (looksLikePersonName(trimmed)) {
                resume.setName(formatName(trimmed));
                return;
            }
        }
    }

    private boolean looksLikePersonName(String trimmed) {
        if (trimmed == null || trimmed.length() < 3 || trimmed.length() > 55) return false;
        if (isKeyword(trimmed)) return false;
        if (trimmed.contains("@") || trimmed.contains("|") || trimmed.contains(":") || trimmed.contains("http") || trimmed.contains("www.")) {
            return false;
        }
        if (Pattern.compile("\\d").matcher(trimmed).find()) return false;
        String[] words = trimmed.split("\\s+");
        if (words.length < 1 || words.length > 5) return false;
        // Reject common role-only headings mistakenly placed on line 1
        String lower = trimmed.toLowerCase();
        if (lower.matches(".*\\b(engineer|developer|manager|analyst|consultant|architect|intern|specialist|executive|designer|coordinator|recruiter|director|officer)\\b.*")) {
            return false;
        }
        return trimmed.matches("^[\\p{L}][\\p{L}\\s.'-]{1,54}$");
    }

    private boolean isKeyword(String text) {
        String lower = text.toLowerCase().trim();
        return lower.contains("resume") || lower.contains("cv") || lower.contains("curriculum vitae")
                || lower.contains("page") || lower.startsWith("email") || lower.startsWith("phone")
                || lower.startsWith("mobile") || lower.startsWith("contact") || lower.startsWith("address")
                || lower.equals("summary") || lower.equals("profile") || lower.equals("objective")
                || lower.equals("experience") || lower.equals("work experience") || lower.equals("education")
                || lower.equals("skills") || lower.equals("technical skills") || lower.equals("projects")
                || lower.equals("certifications") || lower.equals("references") || lower.equals("personal details");
    }

    private String formatName(String name) {
        boolean allUpper = name.equals(name.toUpperCase());
        boolean allLower = name.equals(name.toLowerCase());
        if (!allUpper && !allLower) {
            return name.replaceAll("\\s+", " ").trim();
        }
        return Arrays.stream(name.trim().split("\\s+"))
                .filter(w -> !w.isEmpty())
                .map(word -> word.substring(0, 1).toUpperCase() + word.substring(1).toLowerCase())
                .collect(Collectors.joining(" "));
    }

    private List<String> extractSkills(String text) {
        // RULE: Normalize "Java Script" to "JavaScript"
        String normalizedText;
        try {
            normalizedText = normalizeVariations(text.toLowerCase());
        } catch (Exception e) {
            logger.error("Skill normalization failed: {}", e.getMessage());
            normalizedText = text.toLowerCase();
        }

        List<String> found = new ArrayList<>();

        for (String skill : CONFIRMED_SKILLS) {
            // Check for whole word match
            if (containsWholeWord(normalizedText, skill)) {
                found.add(capitalizeSkill(skill));
            }
        }
        return found;
    }

    private String normalizeVariations(String text) {
        // Regex handles: "java" + whitespace + "script" -> "javascript"
        // (?i) flag not needed as text is already passed as lowerCase
        text = text.replaceAll("java\\s+script", "javascript");
        text = text.replaceAll("react\\s+js", "react");
        text = text.replaceAll("node\\s+js", "node.js");
        text = text.replaceAll("angular\\s+js", "angular");
        text = text.replaceAll("vue\\s+js", "vue");
        return text;
    }

    private boolean containsWholeWord(String text, String word) {
        Pattern pattern = Pattern.compile("\\b" + Pattern.quote(word) + "\\b");
        Matcher matcher = pattern.matcher(text);

        while (matcher.find()) {
            if (word.equalsIgnoreCase("java")) {
                // Check if followed by "script" or "server" (e.g. Java Script, Java Server
                // Pages)
                int end = matcher.end();
                if (end < text.length()) {
                    String nextPart = text.substring(end).trim().toLowerCase();
                    if (nextPart.startsWith("script") || nextPart.startsWith("server")) {
                        continue; // Skip this match, it's not Java
                    }
                }
            }
            return true;
        }
        return false;
    }

    private static final Map<String, String> CANONICAL_SKILLS;
    static {
        Map<String, String> m = new HashMap<>();
        m.put("sql", "SQL");
        m.put("mysql", "MySQL");
        m.put("postgresql", "PostgreSQL");
        m.put("mongodb", "MongoDB");
        m.put("pl/sql", "PL/SQL");
        m.put("aws", "AWS");
        m.put("gcp", "GCP");
        m.put("git", "Git");
        m.put("jpa", "JPA");
        m.put("ai", "AI");
        m.put("nlp", "NLP");
        m.put("qa", "QA");
        m.put("hr", "HR");
        m.put("ats", "ATS");
        m.put("ui design", "UI Design");
        m.put("ux design", "UX Design");
        m.put("html", "HTML");
        m.put("css", "CSS");
        m.put("php", "PHP");
        m.put(".net", ".NET");
        m.put("c++", "C++");
        m.put("c#", "C#");
        m.put("c", "C");
        m.put("javascript", "JavaScript");
        m.put("typescript", "TypeScript");
        m.put("node.js", "Node.js");
        m.put("spring boot", "Spring Boot");
        m.put("rest api", "REST API");
        m.put("soap", "SOAP");
        m.put("graphql", "GraphQL");
        m.put("ci/cd", "CI/CD");
        m.put("rpa", "RPA");
        m.put("erp", "ERP");
        m.put("crm", "CRM");
        m.put("sap", "SAP");
        m.put("abap", "ABAP");
        m.put("hana", "HANA");
        m.put("iot", "IoT");
        m.put("seo", "SEO");
        m.put("sem", "SEM");
        m.put("power bi", "Power BI");
        m.put("adobe xd", "Adobe XD");
        m.put("ios", "iOS");
        m.put("junit", "JUnit");
        m.put("testng", "TestNG");
        CANONICAL_SKILLS = Collections.unmodifiableMap(m);
    }

    private String capitalizeSkill(String skill) {
        String canonical = CANONICAL_SKILLS.get(skill.toLowerCase());
        if (canonical != null) return canonical;
        return skill.substring(0, 1).toUpperCase() + skill.substring(1);
    }

    private Double extractExperience(String text) {
        if (text == null || text.isBlank()) return null;

        // 1. Explicit years mention (e.g. "5 years of experience", "3.5+ yrs exp")
        Pattern explicit = Pattern.compile(
                "(?:experience\\s*[:\\-]?\\s*|having\\s+|with\\s+|over\\s+|around\\s+)?(\\d+(?:\\.\\d+)?)\\+?\\s*(?:years?|yrs?)\\s*(?:of\\s+)?(?:total\\s+|relevant\\s+|professional\\s+|industry\\s+|work\\s+)?(?:experience|exp)?",
                Pattern.CASE_INSENSITIVE);
        Double maxExplicit = null;
        for (String line : text.split("\\r?\\n")) {
            String lower = line.toLowerCase();
            // Avoid degree durations like "4 years B.Tech" or "3 years Bachelor"
            if (lower.matches(".*\\b(b\\.tech|b\\.e|m\\.tech|bachelor|master|degree|diploma|college|university|school)\\b.*")) {
                continue;
            }
            if (!lower.contains("experience") && !lower.contains("exp") && !lower.contains("worked")
                    && !lower.contains("career") && !lower.contains("role")) {
                continue;
            }
            Matcher matcher = explicit.matcher(line);
            while (matcher.find()) {
                try {
                    double years = Double.parseDouble(matcher.group(1));
                    if (years > 0 && years <= 50) {
                        maxExplicit = (maxExplicit == null) ? years : Math.max(maxExplicit, years);
                    }
                } catch (NumberFormatException ignored) {}
            }
        }
        if (maxExplicit != null) {
            return Math.round(maxExplicit * 10.0) / 10.0;
        }

        // 2. Date ranges inside Experience section ONLY (never Education dates)
        String expSection = extractSection(text,
                "^(?:work\\s+experience|professional\\s+experience|employment\\s+history|experience|career\\s+history)\\s*:?$",
                "^(?:education|academic.*|skills|technical\\s+skills|projects|certifications|licenses.*|achievements|awards|summary|objective|personal\\s+details|languages|interests|declaration)\\s*:?$");
        if (expSection != null && !expSection.isBlank()) {
            double calculated = calculateYearsFromDateRanges(expSection);
            if (calculated > 0) {
                return calculated;
            }
        }

        return null;
    }

    private String extractSection(String text, String startHeaderRegex, String stopHeaderRegex) {
        String[] lines = text.split("\\r?\\n");
        Pattern startPat = Pattern.compile(startHeaderRegex, Pattern.CASE_INSENSITIVE);
        Pattern stopPat = Pattern.compile(stopHeaderRegex, Pattern.CASE_INSENSITIVE);
        StringBuilder sb = new StringBuilder();
        boolean capturing = false;
        for (String line : lines) {
            String trimmed = line.replaceAll("\\u00A0", " ").trim();
            if (!capturing) {
                if (startPat.matcher(trimmed).matches()) {
                    capturing = true;
                }
            } else {
                if (!trimmed.isEmpty() && stopPat.matcher(trimmed).matches()) {
                    break;
                }
                sb.append(trimmed).append('\n');
            }
        }
        return sb.length() > 0 ? sb.toString() : null;
    }

    private double calculateYearsFromDateRanges(String sectionText) {
        Map<String, Integer> months = Map.ofEntries(
                Map.entry("jan", 1), Map.entry("january", 1),
                Map.entry("feb", 2), Map.entry("february", 2),
                Map.entry("mar", 3), Map.entry("march", 3),
                Map.entry("apr", 4), Map.entry("april", 4),
                Map.entry("may", 5),
                Map.entry("jun", 6), Map.entry("june", 6),
                Map.entry("jul", 7), Map.entry("july", 7),
                Map.entry("aug", 8), Map.entry("august", 8),
                Map.entry("sep", 9), Map.entry("sept", 9), Map.entry("september", 9),
                Map.entry("oct", 10), Map.entry("october", 10),
                Map.entry("nov", 11), Map.entry("november", 11),
                Map.entry("dec", 12), Map.entry("december", 12)
        );
        java.time.LocalDate now = java.time.LocalDate.now();
        int curY = now.getYear();
        int curM = now.getMonthValue();

        Pattern rangePat = Pattern.compile(
                "(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december)\\s+|(?:0?(\\d{1,2})[/-]))?(19\\d{2}|20\\d{2})\\s*[-–—to]+\\s*(present|current|till\\s*date|now|(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|sept|oct|nov|dec|january|february|march|april|june|july|august|september|october|november|december)\\s+|(?:0?(\\d{1,2})[/-]))?(19\\d{2}|20\\d{2}))",
                Pattern.CASE_INSENSITIVE);
        Matcher m = rangePat.matcher(sectionText);
        int totalMonths = 0;
        while (m.find()) {
            try {
                int sM = 1;
                if (m.group(1) != null) sM = months.getOrDefault(m.group(1).toLowerCase(), 1);
                else if (m.group(2) != null) sM = Math.max(1, Math.min(12, Integer.parseInt(m.group(2))));
                int sY = Integer.parseInt(m.group(3));

                int eY = curY;
                int eM = curM;
                String endWhole = m.group(4).toLowerCase();
                if (!endWhole.contains("present") && !endWhole.contains("current")
                        && !endWhole.contains("till") && !endWhole.equals("now")) {
                    eY = Integer.parseInt(m.group(7));
                    eM = 12;
                    if (m.group(5) != null) eM = months.getOrDefault(m.group(5).toLowerCase(), 12);
                    else if (m.group(6) != null) eM = Math.max(1, Math.min(12, Integer.parseInt(m.group(6))));
                    else if (m.group(1) == null && m.group(2) == null) {
                        sM = 1; eM = 1; // YYYY - YYYY
                    }
                }
                if (sY >= 1980 && eY >= sY && eY <= curY + 1) {
                    int diff = ((eY - sY) * 12) + (eM - sM);
                    if (diff == 0 && eY == sY) diff = 12;
                    if (diff > 0 && diff <= 600) totalMonths += diff;
                }
            } catch (Exception ignored) {}
        }
        return totalMonths > 0 ? Math.round((totalMonths / 12.0) * 10.0) / 10.0 : 0.0;
    }

    private String extractCurrentRole(String text, String extractedName) {
        if (text == null || text.isBlank()) return null;
        Pattern labeled = Pattern.compile("^(?:current\\s+role|role|designation|position|job\\s+title|title)\\s*[:\\-]\\s*(.+)$", Pattern.CASE_INSENSITIVE);
        String[] lines = text.split("\\r?\\n");
        for (int i = 0; i < Math.min(lines.length, 15); i++) {
            String trimmed = lines[i].replaceAll("\\u00A0", " ").trim();
            if (trimmed.isEmpty()) continue;
            Matcher m = labeled.matcher(trimmed);
            if (m.find()) {
                String r = m.group(1).trim();
                if (r.length() >= 2 && r.length() <= 70 && (extractedName == null || !r.equalsIgnoreCase(extractedName))) {
                    return r;
                }
            }
        }
        // Check header lines immediately after candidate name for a clean standalone role title
        Pattern roleHint = Pattern.compile("\\b(Software\\s+Engineer|Software\\s+Developer|Full[\\s-]?Stack\\s+(?:Developer|Engineer)|Frontend\\s+(?:Developer|Engineer)|Backend\\s+(?:Developer|Engineer)|Java\\s+Developer|Python\\s+Developer|React\\s+Developer|Node\\.js\\s+Developer|DevOps\\s+Engineer|Cloud\\s+Engineer|Data\\s+(?:Scientist|Engineer|Analyst)|Business\\s+Analyst|Business\\s+Development\\s+(?:Executive|Manager)|Product\\s+Manager|Project\\s+Manager|QA\\s+Engineer|Test\\s+Engineer|Automation\\s+Engineer|UI/UX\\s+Designer|Technical\\s+Lead|System\\s+Engineer|HR\\s+(?:Executive|Manager)|Technical\\s+Recruiter|Recruiter|Intern|Trainee)\\b", Pattern.CASE_INSENSITIVE);
        for (int i = 0; i < Math.min(lines.length, 6); i++) {
            String trimmed = lines[i].replaceAll("\\u00A0", " ").trim();
            if (trimmed.isEmpty() || trimmed.contains("@") || trimmed.length() > 65) continue;
            if (extractedName != null && trimmed.equalsIgnoreCase(extractedName)) continue;
            if (roleHint.matcher(trimmed).find() && !Pattern.compile("\\d{4}").matcher(trimmed).find()) {
                return trimmed.split("[|•·]")[0].trim();
            }
        }
        return null;
    }

    private List<String> extractEducation(String text) {
        List<String> edu = new ArrayList<>();
        if (text == null || text.isBlank()) return edu;

        String section = extractSection(text,
                "^(?:education|academic\\s+qualifications?|qualifications?|academic\\s+background)\\s*:?$",
                "^(?:experience|work\\s+experience|employment.*|skills|technical\\s+skills|projects|certifications|licenses.*|summary|objective|personal\\s+details|languages|interests|declaration)\\s*:?$");

        Pattern degreePat = Pattern.compile("\\b(B\\.?Tech|B\\.?E\\.?|M\\.?Tech|M\\.?E\\.?|B\\.?Sc|M\\.?Sc|B\\.?Com|B\\.?A\\.?|BCA|MCA|MBA|BBA|Ph\\.?D|Bachelor(?:'s)?|Master(?:'s)?|Diploma|Intermediate|High\\s+School|SSC|HSC)\\b", Pattern.CASE_INSENSITIVE);
        if (section != null) {
            for (String line : section.split("\\r?\\n")) {
                String trimmed = line.replaceAll("^[•\\-*\\s]+", "").trim();
                if (trimmed.length() >= 4 && trimmed.length() <= 140
                        && (degreePat.matcher(trimmed).find()
                        || trimmed.toLowerCase().contains("university")
                        || trimmed.toLowerCase().contains("college")
                        || trimmed.toLowerCase().contains("institute"))) {
                    if (!edu.contains(trimmed)) edu.add(trimmed);
                    if (edu.size() >= 5) break;
                }
            }
        } else {
            for (String line : text.split("\\r?\\n")) {
                String trimmed = line.replaceAll("^[•\\-*\\s]+", "").trim();
                if (trimmed.length() >= 4 && trimmed.length() <= 120 && degreePat.matcher(trimmed).find()) {
                    if (!edu.contains(trimmed)) edu.add(trimmed);
                    if (edu.size() >= 5) break;
                }
            }
        }
        return edu;
    }
}
