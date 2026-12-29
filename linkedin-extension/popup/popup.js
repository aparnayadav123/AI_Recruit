/**
 * RecruitAI LinkedIn Connector — Popup Logic v1.1
 */

const PROD_APP_URL = 'https://ai-recruit-eight.vercel.app';
const DEV_APP_URL  = 'http://localhost:3000';
const PROD_CRM_URL = PROD_APP_URL;

document.addEventListener('DOMContentLoaded', async () => {

    // ── DOM refs ────────────────────────────────────────────────
    const notLinkedInView   = document.getElementById('not-linkedin-view');
    const loginView         = document.getElementById('login-view');
    const profileView       = document.getElementById('profile-view');

    const authBadge         = document.getElementById('auth-badge');
    const authBadgeLabel    = document.getElementById('auth-badge-label');

    const openLinkedInBtn   = document.getElementById('open-linkedin-btn');
    const gotoDashboardBtn  = document.getElementById('goto-dashboard-btn');
    const manualToken       = document.getElementById('manual-token');
    const toggleTokenVis    = document.getElementById('toggle-token-vis');
    const saveTokenBtn      = document.getElementById('save-token-btn');
    const logoutBtn         = document.getElementById('logout-btn');

    const preExtractState   = document.getElementById('pre-extract-state');
    const postExtractState  = document.getElementById('post-extract-state');
    const savedState        = document.getElementById('saved-state');

    const extractBtn        = document.getElementById('extract-btn');
    const extractBtnText    = document.getElementById('extract-btn-text');
    const extractLoader     = document.getElementById('extract-loader');

    const profileAvatar     = document.getElementById('profile-avatar');
    const profileName       = document.getElementById('profile-name');
    const profileRole       = document.getElementById('profile-role');
    const profileLocation   = document.getElementById('profile-location');
    const profileDetails    = document.getElementById('profile-details');

    const saveBtn           = document.getElementById('save-btn');
    const saveBtnText       = document.getElementById('save-btn-text');
    const saveLoader        = document.getElementById('save-loader');
    const reExtractBtn      = document.getElementById('re-extract-btn');

    const savedName         = document.getElementById('saved-name');
    const viewInCrmBtn      = document.getElementById('view-in-crm-btn');
    const extractAnotherBtn = document.getElementById('extract-another-btn');

    const statusToast       = document.getElementById('status-toast');

    // ── State ────────────────────────────────────────────────────
    let extractedData = null;
    let savedCandidateId = null;
    let currentTab = null;
    let appBaseUrl = PROD_APP_URL;

    // ── Helpers ──────────────────────────────────────────────────
    function showView(v) {
        [notLinkedInView, loginView, profileView].forEach(el => el && el.classList.add('hidden'));
        v && v.classList.remove('hidden');
    }
    function showSubState(s) {
        [preExtractState, postExtractState, savedState].forEach(el => el && el.classList.add('hidden'));
        s && s.classList.remove('hidden');
    }
    function showToast(msg, type = 'info') {
        statusToast.textContent = msg;
        statusToast.className = `status-toast toast-${type}`;
        statusToast.classList.remove('hidden');
        setTimeout(() => statusToast.classList.add('hidden'), 3500);
    }
    function setExtractLoading(on) {
        extractBtn.disabled = on;
        extractBtnText.textContent = on ? 'Extracting...' : 'Extract Profile';
        on ? extractLoader.classList.remove('hidden') : extractLoader.classList.add('hidden');
    }
    function setSaveLoading(on) {
        saveBtn.disabled = on;
        saveBtnText.textContent = on ? 'Saving...' : 'Save to RecruitAI';
        on ? saveLoader.classList.remove('hidden') : saveLoader.classList.add('hidden');
    }
    function renderProfile(data) {
        const initial = (data.name || '?').charAt(0).toUpperCase();
        profileAvatar.textContent = initial;
        profileName.textContent   = data.name || 'Unknown Name';

        let cleanRole = data.primaryRole || data.headline || '';
        cleanRole = cleanRole.replace(/verify\s*in\s*\d+\s*minutes?|verified|she\/her|he\/him|they\/them/i, '').trim();
        profileRole.textContent   = cleanRole;
        profileLocation.textContent = data.locality || data.location || '';

        // Detail rows
        const rows = [];
        const org = data.currentOrganization || data.company;
        if (org && org !== 'N/A') {
            rows.push({ label: 'Company', value: org });
        }
        if (data.email && !data.email.startsWith('linkedin-')) {
            rows.push({ label: 'Email', value: data.email });
        }
        if (data.phone) {
            rows.push({ label: 'Phone', value: data.phone });
        }
        if (data.totalExperienceYears !== undefined && data.totalExperienceYears !== null) {
            rows.push({ label: 'Experience', value: `${data.totalExperienceYears} yrs` });
        }
        if (data.skills && data.skills.length > 0) {
            rows.push({ label: `Skills (${data.skills.length})`, value: null, skills: data.skills.slice(0, 15), totalCount: data.skills.length });
        }
        if (data.about && data.about.length > 10) {
            const truncatedAbout = data.about.length > 120 ? data.about.substring(0, 120) + '...' : data.about;
            rows.push({ label: 'About', value: truncatedAbout });
        }

        profileDetails.innerHTML = rows.map(r => {
            if (r.skills) {
                let chips = r.skills.map(s => `<span class="skill-chip">${s}</span>`).join('');
                if (r.totalCount > 15) {
                    chips += `<span class="skill-chip font-bold">+${r.totalCount - 15} more</span>`;
                }
                return `<div class="detail-row"><span class="detail-label">${r.label}</span></div><div class="skill-chips">${chips}</div>`;
            }
            return `<div class="detail-row"><span class="detail-label">${r.label}</span><span class="detail-value">${r.value}</span></div>`;
        }).join('');
    }
    function sendExtractMessage(tabId, callback) {
        chrome.tabs.sendMessage(tabId, { action: 'EXTRACT_PROFILE' }, (resp) => {
            if (chrome.runtime.lastError) {
                // If content script was disconnected (e.g. after extension reload), automatically inject and retry
                chrome.scripting.executeScript({
                    target: { tabId: tabId },
                    files: ['scripts/content.js']
                }, () => {
                    if (chrome.runtime.lastError) {
                        callback(null, 'Please refresh this LinkedIn tab (F5) and try again.');
                        return;
                    }
                    setTimeout(() => {
                        chrome.tabs.sendMessage(tabId, { action: 'EXTRACT_PROFILE' }, (resp2) => {
                            if (chrome.runtime.lastError) {
                                callback(null, 'Please refresh this LinkedIn tab (F5) and try again.');
                                return;
                            }
                            callback(resp2, null);
                        });
                    }, 250);
                });
                return;
            }
            callback(resp, null);
        });
    }

    // ── Initialise ───────────────────────────────────────────────
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab;

    // Detect which environment user is on
    if (tab && tab.url && tab.url.includes('localhost')) {
        appBaseUrl = DEV_APP_URL;
    }
    gotoDashboardBtn && (gotoDashboardBtn.onclick = () =>
        chrome.tabs.create({ url: `${appBaseUrl}/settings` })
    );
    openLinkedInBtn && (openLinkedInBtn.onclick = () =>
        chrome.tabs.create({ url: 'https://www.linkedin.com/in/' })
    );

    // Check auth token
    const storage = await chrome.storage.local.get(['jwt_token']);
    const hasToken = !!storage.jwt_token;

    if (hasToken) {
        authBadge.classList.remove('hidden');
        authBadgeLabel.textContent = 'Connected';
    }

    // Routing
    if (!tab || !tab.url || !tab.url.includes('linkedin.com/in/')) {
        showView(notLinkedInView);
    } else if (!hasToken) {
        showView(loginView);
    } else {
        showView(profileView);
        showSubState(preExtractState);
    }

    // ── Token UI ─────────────────────────────────────────────────
    toggleTokenVis && toggleTokenVis.addEventListener('click', () => {
        manualToken.type = manualToken.type === 'password' ? 'text' : 'password';
    });

    saveTokenBtn && saveTokenBtn.addEventListener('click', () => {
        const token = (manualToken.value || '').trim();
        if (!token || token.split('.').length < 3) {
            showToast('Invalid token format. Paste the full JWT.', 'error');
            return;
        }
        chrome.storage.local.set({ jwt_token: token }, () => {
            showToast('Extension activated!', 'success');
            authBadge.classList.remove('hidden');
            setTimeout(() => {
                showView(profileView);
                showSubState(preExtractState);
            }, 800);
        });
    });

    logoutBtn && logoutBtn.addEventListener('click', () => {
        chrome.storage.local.remove(['jwt_token', 'backend_url'], () => {
            authBadge.classList.add('hidden');
            showView(loginView);
            showToast('Disconnected', 'info');
        });
    });

    // ── Self-Contained Async LinkedIn DOM Extractor Function ──────────
    // Executes directly in the LinkedIn tab context via chrome.scripting.executeScript
    async function directExtractLinkedInDOM() {
        try {
            const expTarget = document.querySelector('#experience, [id*="experience"], a[href*="details/experience"]');
            if (expTarget) {
                expTarget.scrollIntoView({ behavior: 'instant', block: 'center' });
            } else {
                window.scrollTo({ top: 1200, behavior: 'instant' });
            }
            await new Promise(r => setTimeout(r, 350));
            window.scrollTo({ top: 2400, behavior: 'instant' });
            await new Promise(r => setTimeout(r, 200));
            window.scrollTo({ top: 0, behavior: 'instant' });
            await new Promise(r => setTimeout(r, 100));
        } catch (_) {}

        const data = {
            name: '',
            headline: '',
            role: '',
            primaryRole: '',
            rawHeadline: '',
            location: '',
            country: '',
            locality: '',
            currentOrganization: '',
            company: '',
            email: '',
            phone: '',
            totalExperienceYears: 0,
            experience: 0,
            skills: [],
            languages: [],
            about: '',
            summary: '',
            profileUrl: window.location.href.split('?')[0].replace(/\/overlay\/.*$/, ''),
            extractedAt: new Date().toISOString()
        };

        // Constants and Helpers
        const MONTH_MAP = { jan:1, feb:2, mar:3, apr:4, may:5, jun:6, jul:7, aug:8, sep:9, oct:10, nov:11, dec:12 };
        const currentYear = new Date().getFullYear();
        const currentMonth = new Date().getMonth() + 1;
        let earliestCareerYear = 9999;
        let earliestCareerMonth = 1;

        // Generic email filter
        function isGenericEmail(mail) {
            if (!mail || !mail.includes('@')) return true;
            const prefix = mail.split('@')[0].toLowerCase();
            const bad = ['hr','careers','career','jobs','job','info','support','admin','contact','help','sales','press','media','marketing','team','privacy','legal','security','notifications','no-reply','noreply','hello','welcome','office','enquiry','inquiries','feedback','billing'];
            return bad.includes(prefix);
        }

        // Clean company name
        function cleanOrg(raw) {
            if (!raw) return '';
            let text = String(raw).trim();
            text = text.replace(/^(?:You\s+both\s+(?:work|worked)\s+at|You\s+and\s+[\w\s]+\s+(?:work|worked)\s+at|Works?\s+at|Working\s+at)\s+/i, '');
            text = text.replace(/^(?:Current\s+Company|Company)\s*[:=-]?\s*/i, '');
            text = text.replace(/\s+(?:started\s+at|after\s+you\s+did|before\s+you\s+did).*$/i, '');
            text = text.replace(/\s*·.*$/, '');
            text = text.replace(/\s+(?:and|&)\s+\d+\s+other.*$/i, '');
            return text.replace(/^[•·\s\-]+/, '').trim();
        }

        // Date Range parser - supports both month+year and year-only ranges
        function parseDateRangeMonths(text) {
            if (!text) return 0;
            const clean = String(text).replace(/[\u00A0\u200B\u200C\u200D\uFEFF]/g, ' ').trim();
            
            // 1. Month Year - Month Year / Present (e.g. Jan 2022 - Present or Jan 2022 to Mar 2024 or 01/2022 - Present)
            const rangeMatch = clean.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4})\s*[-–—至~–—\/\s]+(?:to|-–—至~|\s+)\s*(Present|Current|Now|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4}))/i)
                || clean.match(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4})\s*[-–—至~]\s*(Present|Current|Now|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4}))/i);
            if (rangeMatch) {
                const startMonth = MONTH_MAP[rangeMatch[1].substr(0, 3).toLowerCase()] || 1;
                const startYear = parseInt(rangeMatch[2], 10);
                let endMonth = currentMonth;
                let endYear = currentYear;
                if (!/present|current|now/i.test(rangeMatch[3])) {
                    endYear = parseInt(rangeMatch[4], 10);
                    const endMStr = rangeMatch[3].match(/^[a-zA-Z]+/);
                    if (endMStr && MONTH_MAP[endMStr[0].substr(0, 3).toLowerCase()] !== undefined) {
                        endMonth = MONTH_MAP[endMStr[0].substr(0, 3).toLowerCase()];
                    }
                }
                if (startYear >= 1990 && endYear >= startYear) {
                    const totalM = ((endYear - startYear) * 12) + (endMonth - startMonth) + 1;
                    return Math.max(1, totalM);
                }
            }

            // 2. Year Only - Year Only / Present (e.g. 2022 - 2024, 2023 - Present, 2022 to 2024)
            const yearOnlyMatch = clean.match(/\b(19\d{2}|20\d{2})\s*(?:[-–—至~]|to)\s*(Present|Current|Now|19\d{2}|20\d{2})\b/i);
            if (yearOnlyMatch) {
                const startYear = parseInt(yearOnlyMatch[1], 10);
                let endYear = currentYear;
                let endMonth = currentMonth;
                if (!/present|current|now/i.test(yearOnlyMatch[2])) {
                    endYear = parseInt(yearOnlyMatch[2], 10);
                    endMonth = 12;
                }
                if (startYear >= 1990 && endYear >= startYear) {
                    const totalM = ((endYear - startYear) * 12) + (endMonth - 1) + 1;
                    return Math.max(1, totalM);
                }
            }

            return 0;
        }

        function parseDur(text) {
            if (!text) return 0;
            const clean = String(text).replace(/[\u00A0\u200B\u200C\u200D\uFEFF]/g, ' ').trim();
            const mFull = clean.match(/(\d+)\s*(?:yrs?|years?)\s*(?:and|,|·|•|-)?\s*(\d+)\s*(?:mos?|months?)/i);
            if (mFull) return (parseInt(mFull[1], 10) * 12) + parseInt(mFull[2], 10);
            const mYr = clean.match(/(\d+(?:\.\d+)?)\+?\s*(?:yrs?|years?)/i);
            if (mYr) return Math.round(parseFloat(mYr[1]) * 12);
            const mMo = clean.match(/(?:^|[·•\-\(\s])(\d+)\s*(?:mos?|months?)/i);
            if (mMo) return parseInt(mMo[1], 10);
            const dateMonths = parseDateRangeMonths(clean);
            if (dateMonths > 0) return dateMonths;
            return 0;
        }

        function calculateTotalExperienceFromBlock(block) {
            if (!block) return 0;
            const cleanBlock = String(block).replace(/[\u00A0\u200B\u200C\u200D\uFEFF]/g, ' ');
            const lines = cleanBlock.split('\n').map(l => l.trim()).filter(Boolean);
            let totalMonths = 0;
            let earliestYear = 9999;
            let earliestMonth = 1;

            const dateMatches = cleanBlock.matchAll(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4})\b/gi);
            for (const dm of dateMatches) {
                const mStr = dm[1].substr(0, 3).toLowerCase();
                const m = MONTH_MAP[mStr] || 1;
                const y = parseInt(dm[2], 10);
                if (y >= 1995 && y <= currentYear) {
                    if (y < earliestYear || (y === earliestYear && m < earliestMonth)) {
                        earliestYear = y;
                        earliestMonth = m;
                    }
                    if (y < earliestCareerYear || (y === earliestCareerYear && m < earliestCareerMonth)) {
                        earliestCareerYear = y;
                        earliestCareerMonth = m;
                    }
                }
            }

            // Identify company blocks and grouped roles (avoid double counting header + sub-roles)
            let currentCompanyHeaderDur = 0;
            let currentSubRolesSum = 0;
            let hasSubRoles = false;
            const finalCompanyTotals = [];

            function flushCompany() {
                if (hasSubRoles) {
                    const compDur = Math.max(currentCompanyHeaderDur, currentSubRolesSum);
                    if (compDur > 0) finalCompanyTotals.push(compDur);
                } else if (currentCompanyHeaderDur > 0) {
                    finalCompanyTotals.push(currentCompanyHeaderDur);
                }
                currentCompanyHeaderDur = 0;
                currentSubRolesSum = 0;
                hasSubRoles = false;
            }

            for (let i = 0; i < lines.length; i++) {
                const line = lines[i];

                // Stop only on sections that come AFTER Experience (Education, Certifications, Projects, etc.)
                if (/^(?:Education|Licenses\s*(?:&|and)?\s*certifications|Certifications|Volunteer\s*experience|Publications|Projects|Honors\s*(?:&|and)?\s*awards|Recommendations|Courses|Test\s*scores|Organizations|Interests|Causes)\s*$/i.test(line)) {
                    flushCompany();
                    break;
                }

                const isGroupHeader = /^(?:Full-time|Part-time|Contract|Freelance|Self-employed|Internship)?\s*[·•-]?\s*\d+\s*(?:yrs?|years?|mos?|months?)/i.test(line) && !/[-–—至~]\s*(?:Present|Current|Now|\d{4})/i.test(line);
                const hasDateRange = /\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|\d{4})\s*[-–—至~]/i.test(line);

                if (isGroupHeader) {
                    // Group header duration (e.g. "Full-time · 1 yr 6 mos")
                    flushCompany();
                    currentCompanyHeaderDur = parseDur(line);
                } else if (hasDateRange) {
                    const dur = parseDur(line) || parseDateRangeMonths(line);
                    if (dur > 0) {
                        if (currentCompanyHeaderDur > 0) {
                            hasSubRoles = true;
                            currentSubRolesSum += dur;
                        } else {
                            // Standalone role
                            finalCompanyTotals.push(dur);
                        }
                    }
                } else {
                    const dur = parseDur(line);
                    if (dur > 0 && !hasDateRange && !/^(about|summary|skills|languages)/i.test(line)) {
                        if (currentCompanyHeaderDur === 0) {
                            currentCompanyHeaderDur = dur;
                        }
                    }
                }
            }
            flushCompany();

            if (finalCompanyTotals.length > 0) {
                totalMonths = finalCompanyTotals.reduce((sum, d) => sum + d, 0);
            } else {
                const dateRangeRegex = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4})\s*[-–—至~]\s*(Present|Current|Now|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(\d{4}))/gi;
                const ranges = [...cleanBlock.matchAll(dateRangeRegex)];
                for (const r of ranges) {
                    const sM = MONTH_MAP[r[1].substr(0, 3).toLowerCase()] || 1;
                    const sY = parseInt(r[2], 10);
                    let eM = currentMonth;
                    let eY = currentYear;
                    if (!/present|current|now/i.test(r[3])) {
                        eY = parseInt(r[4], 10);
                        const emStr = r[3].match(/^[a-zA-Z]+/);
                        if (emStr) eM = MONTH_MAP[emStr[0].substr(0, 3).toLowerCase()] || 1;
                    }
                    if (sY >= 1995 && eY >= sY) {
                        totalMonths += Math.max(1, ((eY - sY) * 12) + (eM - sM) + 1);
                    }
                }
            }

            if (totalMonths === 0 && earliestYear < 9999 && earliestYear <= currentYear) {
                totalMonths = ((currentYear - earliestYear) * 12) + (currentMonth - earliestMonth) + 1;
            }

            return totalMonths;
        }

        // Helper: Validate headline/role candidate against candidate name and badges
        function isInvalidHeadline(text, candidateName) {
            if (!text) return true;
            let clean = String(text)
                .replace(/[\u00A0\u200B\u200C\u200D\uFEFF]/g, ' ')
                .replace(/[\(\[\（\【][^\)\]\）\】]*[\)\]\）\】]/g, ' ')
                .replace(/[·•\s]*(?:1st|2nd|3rd|3rd\+)\s*$/i, '')
                .replace(/^(?:1st|2nd|3rd|3rd\+)[·•\s]*/i, '')
                .replace(/\s+/g, ' ').trim().toLowerCase();
            if (!clean || clean.length < 2) return true;

            // Check candidate name match
            if (candidateName) {
                const cleanName = String(candidateName)
                    .replace(/[\(\[\（\【][^\)\]\）\】]*[\)\]\）\】]/g, ' ')
                    .replace(/\s+/g, ' ').trim().toLowerCase();
                if (clean === cleanName) return true;
                if (clean.includes(cleanName) && clean.length < cleanName.length + 12) return true;
                if (cleanName.includes(clean)) return true;
                const nameTokens = cleanName.split(/\s+/).filter(t => t.length > 1);
                const txtTokens = clean.split(/\s+/).filter(t => t.length > 1);
                if (nameTokens.length > 0 && txtTokens.length > 0 && txtTokens.every(t => nameTokens.includes(t))) return true;
            }

            // Check pronouns, verification, contact info, connections, degrees
            if (/^(?:he\/him|she\/her|they\/them|verify\s*in\s*\d+|verified|contact\s*info|connections?|followers?|mutual\s*connections?|1st|2nd|3rd|3rd\+|·\s*2nd|·\s*1st|·\s*3rd)$/i.test(clean)) return true;
            if (/(?:connections|followers|contact info|verify in \d+ minutes|verified)/i.test(clean) && !/(?:engineer|developer|architect|specialist|lead|manager|analyst|programmer|executive|consultant|associate|director|recruiter|coordinator|officer)/i.test(clean)) return true;
            return false;
        }

        // Helper: Universal Clean Role Extraction across all LinkedIn profiles dynamically
        function extractCleanRole(rawHeadline, aboutText, experienceList, candidateName) {
            let raw = (rawHeadline || '').trim();
            raw = raw.replace(/\s*[\(\[\（\【][^\)\]\）\】]*[\)\]\）\】]\s*/g, ' ').trim();
            raw = raw.replace(/^(?:Aspiring|Passionate\s+about|Working\s+as\s+an?|I'm\s+an?|Experienced|Senior|Junior|Lead)?\s*(?:Seeking\s+opportunities|Open\s+to\s+work|Immediate\s+joiner|Looking\s+for\s+roles?)[,\s:|-]*/i, '').trim() || raw;
            raw = raw.replace(/^(?:Open\s+to\s+work|Seeking\s+opportunities|Actively\s+looking|Immediate\s+joiner)[\s:|-]*/i, '').trim();

            function isValid(role) {
                if (!role || role.length < 2) return false;
                if (isInvalidHeadline(role, candidateName)) return false;
                return true;
            }

            // Direct match for concise single headlines without delimiters (e.g. "Business Development Executive")
            if (raw && !/[|·•\/\n–—]/.test(raw) && raw.split(/\s+/).length <= 6) {
                let cleaned = raw.replace(/\s+(?:at|@)\s+.*$/i, '').trim();
                cleaned = cleaned.replace(/^(?:Aspiring|Passionate\s+about|Working\s+as\s+an?|I'm\s+an?|Experienced)\s+/i, '').trim();
                if (isValid(cleaned)) {
                    return cleaned;
                }
            }

            const segments = raw.split(/[|·•\/\n–—]/).map(s => s.trim()).filter(s => s.length > 1);

            const roleKeywordRegex = /\b(Business\s+Development\s+Executive|Business\s+Development\s+Manager|Business\s+Development\s+Associate|Business\s+Development\s+Representative|BDE|BDM|BDR|SDR|Sales\s+Development\s+Representative|Account\s+Executive|Senior\s+Account\s+Executive|Sales\s+Executive|Sales\s+Manager|Client\s+Relations\s+Manager|Client\s+Relations\s+Specialist|Client\s+Partner|HR\s+Executive|HR\s+Manager|HR\s+Generalist|HR\s+Specialist|Human\s+Resources\s+Executive|Human\s+Resources\s+Manager|Talent\s+Acquisition\s+Specialist|Talent\s+Acquisition\s+Manager|Technical\s+Recruiter|Recruiter|Marketing\s+Executive|Marketing\s+Manager|Digital\s+Marketing\s+Executive|Operations\s+Executive|Operations\s+Manager|Bilingual\s+Software\s+Engineer|Bilingual\s+Engineer|Bilingual\s+Developer|Bilingual\s+Executive|Bilingual\s+Interpreter|Interpreter|Translator|Full[\s-]?Stack\s+Developer|Full[\s-]?Stack\s+Engineer|Frontend\s+Developer|Frontend\s+Engineer|Front-End\s+Developer|Backend\s+Developer|Backend\s+Engineer|Web\s+Developer|Software\s+Developer|Software\s+Engineer|Application\s+Developer|Java\s+Developer|Python\s+Developer|React(?:\.js)?\s+Developer|Node(?:\.js)?\s+Developer|DevOps\s+Engineer|Cloud\s+Engineer|Site\s+Reliability\s+Engineer|SRE|QA\s+Engineer|Automation\s+Engineer|Test\s+Engineer|SDET|Manual\s+Tester|Scrum\s+Master|Agile\s+Coach|Product\s+Owner|Product\s+Manager|Project\s+Manager|Program\s+Manager|Data\s+Engineer|Data\s+Scientist|Data\s+Analyst|Business\s+Analyst|UI\/UX\s+Designer|Product\s+Designer|Graphic\s+Designer|Systems?\s+Engineer|Network\s+Engineer|Database\s+Administrator|DBA|Technical\s+Lead|Engineering\s+Manager|Solution\s+Architect|Cloud\s+Architect|Enterprise\s+Architect|Programmer\s+Analyst|Programming\s+Analyst|Systems\s+Analyst|Technical\s+Support\s+Engineer|IT\s+Support\s+Specialist|Consultant|Specialist|Intern|Trainee|Graduate\s+Engineer\s+Trainee|Student|Researcher)\b/i;

            for (const seg of segments) {
                const match = seg.match(roleKeywordRegex);
                if (match) {
                    let cleaned = seg.replace(/\s+(?:at|@)\s+.*$/i, '').trim();
                    cleaned = cleaned.replace(/^(?:Aspiring|Passionate\s+about|Working\s+as\s+an?|I'm\s+an?|Experienced)\s+/i, '').trim();
                    cleaned = cleaned.replace(/\s*·.*$/, '').trim();
                    if (isValid(cleaned)) return cleaned;
                }
            }

            const singleRoleKeywords = [
                'Developer', 'Engineer', 'Architect', 'Manager', 'Lead', 'Consultant', 'QA',
                'Analyst', 'Scientist', 'Tester', 'Specialist', 'Designer', 'Master', 'Admin',
                'Intern', 'Student', 'Trainee', 'Programmer', 'Associate', 'Executive', 'Officer',
                'Representative', 'Director', 'Recruiter', 'Coordinator', 'Strategist', 'Advisor',
                'Interpreter', 'Translator', 'Partner', 'Head', 'Founder', 'President'
            ];
            for (const seg of segments) {
                if (singleRoleKeywords.some(kw => new RegExp(`\\b${kw}\\b`, 'i').test(seg))) {
                    let cleaned = seg.replace(/\s+(?:at|@)\s+.*$/i, '').trim();
                    cleaned = cleaned.replace(/^(?:Aspiring|Passionate\s+about|Working\s+as\s+an?|I'm\s+an?|Experienced)\s+/i, '').trim();
                    if (isValid(cleaned)) return cleaned;
                }
            }

            if (experienceList && experienceList.length > 0 && experienceList[0].title) {
                const expTitle = experienceList[0].title.split(/\s+(?:at|@|-)\s+/i)[0].trim();
                if (isValid(expTitle) && !/full-time|part-time|contract/i.test(expTitle)) {
                    return expTitle;
                }
            }

            if (segments.length > 0 && segments[0].length > 1) {
                let segClean = segments[0].replace(/\s+(?:at|@)\s+.*$/i, '').trim();
                segClean = segClean.replace(/^(?:Aspiring|Passionate\s+about|Working\s+as\s+an?|I'm\s+an?|Experienced)\s+/i, '').trim();
                if (isValid(segClean)) {
                    return segClean;
                }
            }

            if (aboutText) {
                const firstSentence = aboutText.split(/[.!?\n]/)[0];
                const m = firstSentence.match(/(?:working as an?|I am an?|experienced as an?)\s+([^,.]+)/i);
                if (m && isValid(m[1].trim())) return m[1].trim();
            }

            return '';
        }

        // Helper: Extract contact fields from any modal element
        function parseContactFromModal(modal) {
            if (!modal) return;
            const text = modal.innerText || '';

            // Email extraction
            const mailto = modal.querySelector('a[href^="mailto:"]');
            if (mailto) {
                const m = (mailto.getAttribute('href') || mailto.innerText || '').replace(/^mailto:/i, '').split('?')[0].trim();
                if (m.includes('@') && !isGenericEmail(m)) data.email = m;
            }
            if (!data.email) {
                const matches = text.match(/[a-zA-Z0-9+_.-]+@[a-zA-Z0-9.-]+\.[a-zA-Z0-9-]{2,}/g) || [];
                for (const m of matches) {
                    if (!isGenericEmail(m)) { data.email = m.trim(); break; }
                }
            }

            // Phone extraction
            const tel = modal.querySelector('a[href^="tel:"]');
            if (tel) {
                const p = (tel.getAttribute('href') || tel.innerText || '').replace(/^tel:/i, '').replace(/\s*\([^)]*\)/g, '').trim();
                if (p.replace(/\D/g, '').length >= 7) data.phone = p;
            }

            // DOM Section for Phone
            if (!data.phone) {
                const phoneSection = modal.querySelector('section.ci-phone, .pv-contact-info__contact-type.ci-phone, [class*="ci-phone"]')
                    || Array.from(modal.querySelectorAll('section, div')).find(s => /phone|mobile/i.test(s.querySelector('h3, h4, span, header')?.innerText || ''));
                if (phoneSection) {
                    const secText = phoneSection.innerText || '';
                    const m10 = secText.match(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/);
                    if (m10) {
                        data.phone = m10[0].replace(/^\+91[\s-]*/, '').trim();
                    } else {
                        const cleaned = secText.replace(/phone|mobile/gi, '').replace(/\([^)]*\)/g, '').trim();
                        if (cleaned.replace(/\D/g, '').length >= 7) {
                            data.phone = cleaned.split('\n').map(l => l.trim()).find(l => l.replace(/\D/g, '').length >= 7) || cleaned;
                        }
                    }
                }
            }

            // Labeled text match (e.g. "Phone\n6304930942 (Mobile)")
            if (!data.phone) {
                const pMatch = text.match(/(?:Phone|Mobile|Contact Number|Tel)\s*[\n\r:]+\s*([^\n\r<]+)/i);
                if (pMatch) {
                    const cleaned = pMatch[1].replace(/\s*\([^)]*\)/g, '').trim();
                    if (cleaned.replace(/\D/g, '').length >= 7 && !/^(address|email|birthday|connected|website|profile)$/i.test(cleaned)) {
                        data.phone = cleaned;
                    }
                }
            }

            // Indian 10-digit mobile number pattern (e.g. 6304930942 or +91 6304930942)
            if (!data.phone) {
                const m10 = text.match(/\b(?:\+?91[\s-]?)?[6-9]\d{9}\b/);
                if (m10) {
                    data.phone = m10[0].replace(/^\+91[\s-]*/, '').trim();
                }
            }

            // General phone number pattern in modal
            if (!data.phone) {
                const numMatches = text.match(/(?:\+?\d{1,4}[-.\s]?)?\(?\d{2,5}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,5}/g) || [];
                for (const num of numMatches) {
                    const digits = num.replace(/\D/g, '');
                    if (digits.length >= 8 && digits.length <= 15) {
                        data.phone = num.trim();
                        break;
                    }
                }
            }
        }

        // 1. JSON-LD Structured Data (for Name, Location, fallback Org and fallback Role)
        let jsonLdOrg = '';
        let jsonLdRole = '';
        try {
            const scripts = document.querySelectorAll('script[type="application/ld+json"]');
            for (const s of scripts) {
                let json;
                try { json = JSON.parse(s.textContent); } catch (_) { continue; }
                const graph = json['@graph'] || (Array.isArray(json) ? json : [json]);
                const person = (graph || []).find(o => o && (o['@type'] === 'Person' || (Array.isArray(o['@type']) && o['@type'].includes('Person'))));
                if (!person) continue;

                if (person.name) {
                    data.name = String(person.name).replace(/\s*[\(\[\（\【].*?[\)\]\）\】]\s*/g, ' ').replace(/\s+/g, ' ').trim();
                }
                if (person.jobTitle) {
                    const jt = Array.isArray(person.jobTitle) ? person.jobTitle[0] : person.jobTitle;
                    if (jt) {
                        jsonLdRole = String(jt).split('||')[0].replace(/JLPT\s*N[1-5].*$/i, '').trim();
                    }
                }
                const addr = person.address;
                if (addr && typeof addr === 'object') {
                    const loc = addr.addressLocality || '';
                    const reg = addr.addressRegion || '';
                    let c = addr.addressCountry || '';
                    if (c && typeof c === 'object') c = c.name || '';
                    data.location = [loc, reg, c].filter(Boolean).join(', ');
                    data.locality = [loc, reg].filter(Boolean).join(', ') || loc;
                    data.country = c;
                }
                const works = person.worksFor;
                if (works) {
                    const w = Array.isArray(works) ? works[0] : works;
                    if (w && w.name) jsonLdOrg = cleanOrg(w.name);
                }
                break;
            }
        } catch (_) {}

        // 2. Name from DOM
        const isGenericNavName = (n) => !n || n.trim().length < 2 || /^(linkedin|linkedin member|feed|home|notifications|messaging|jobs|my network|recruitai)$/i.test(n.trim());
        if (!data.name || isGenericNavName(data.name)) {
            const nameEl = document.querySelector('h1.text-heading-xlarge, .pv-top-card-layout__title, h1.v-align-middle, .pv-text-details__left-panel h1, main h1');
            if (nameEl && nameEl.innerText) {
                const cleanedName = nameEl.innerText.replace(/[\(\[\（\【][^\)\]\）\】]*[\)\]\）\】]/g, ' ').replace(/\s+/g, ' ').trim();
                if (!isGenericNavName(cleanedName)) data.name = cleanedName;
            }
        }
        if (!data.name || isGenericNavName(data.name)) {
            const t = (document.title || '').split('|')[0].replace('LinkedIn', '').replace(/^\(\d+\)\s*/, '').replace(/[\(\[\（\【][^\)\]\）\】]*[\)\]\）\】]/g, ' ').trim();
            if (!isGenericNavName(t)) data.name = t;
            else data.name = '';
        }

        // 3. Top Card Headline from DOM (Targeted selectors with candidate name rejection)
        const headlineCandidateSelectors = [
            '.pv-text-details__left-panel .text-body-medium.break-words',
            '.pv-text-details__left-panel .text-body-medium',
            '[data-view-name="profile-top-card"] .text-body-medium.break-words',
            '[data-view-name="profile-top-card"] div.text-body-medium',
            '.text-body-medium.break-words',
            '.top-card-layout__headline',
            '.profile-info-subheader__headline',
            '[data-test-id="headline"]',
            '.pv-text-details__left-panel div:nth-child(2)',
            'main section:first-of-type .text-body-medium',
            'main section [data-view-name="profile-top-card"] .text-body-medium',
            '.flex-1.mr5 h2',
        ];

        for (const sel of headlineCandidateSelectors) {
            const headEls = document.querySelectorAll(sel);
            for (const headEl of headEls) {
                if (headEl.closest('h1')) continue;
                const txt = (headEl.innerText || '').trim();
                if (isInvalidHeadline(txt, data.name)) continue;
                data.rawHeadline = txt;
                break;
            }
            if (data.rawHeadline) break;
        }

        if (!data.rawHeadline || data.rawHeadline.length < 2) {
            const nameH1 = document.querySelector('h1.text-heading-xlarge, .pv-top-card-layout__title, h1');
            if (nameH1) {
                const container = nameH1.closest('.pv-text-details__left-panel') || nameH1.parentElement;
                if (container) {
                    const candidates = container.querySelectorAll('.text-body-medium, h2, div, p');
                    for (const c of candidates) {
                        if (c.closest('h1') || c.tagName.toLowerCase() === 'h1') continue;
                        const txt = (c.innerText || '').trim();
                        if (!isInvalidHeadline(txt, data.name)) {
                            data.rawHeadline = txt;
                            break;
                        }
                    }
                }
            }
        }

        if (!data.rawHeadline || data.rawHeadline.length < 2) {
            const t = (document.title || '').replace(/^\(\d+\)\s*/, '').replace(/\s*\|\s*LinkedIn$/i, '').trim();
            const sepMatch = t.match(/\s+[-–—|:]\s+(.+)$/);
            if (sepMatch && sepMatch[1] && !isInvalidHeadline(sepMatch[1], data.name)) {
                data.rawHeadline = sepMatch[1].trim();
            }
        }

        // 4. Location from DOM
        if (!data.location) {
            const locEl = document.querySelector('.pv-text-details__left-panel .text-body-small.inline, .top-card-layout__first-subline span');
            if (locEl && locEl.innerText) {
                data.location = locEl.innerText.split('·')[0].split('Contact info')[0].trim();
                data.locality = data.location;
            }
        }

        // 5. Scoped DOM Experience Section (Source of truth for Company, Role, and Experience)
        const expSection = document.querySelector('#experience')?.closest('section')
                        || document.querySelector('[id*="experience"]')?.closest('section')
                        || document.querySelector('section:has(#experience)')
                        || document.querySelector('#experience')?.parentElement
                        || Array.from(document.querySelectorAll('section')).find(s => {
                            const h = s.querySelector('h2, h3, span, .pvs-header__title');
                            return h && /experience/i.test((h.innerText || '').trim());
                        });

        let expCompName = '';
        let expRoleTitle = '';
        let expSectionMonths = 0;

        if (expSection) {
            const expText = expSection.innerText || '';
            const expLines = expText
                .replace(/[\u00A0\u200B\u200C\u200D\uFEFF]/g, ' ')
                .split('\n')
                .map(l => l.trim())
                .filter(l => l && !/^(experience|show all|skills:|education|licenses)/i.test(l) && !/^[•·\s]+$/.test(l));

            if (expLines.length > 0) {
                const isGrouped = /^(?:Full-time|Part-time|Contract|Freelance|Self-employed|Internship)\s*[·•-]\s*\d+\s*(?:yrs?|years?|mos?|months?)/i.test(expLines[1])
                    || /^\d+\s*(?:yrs?|years?|mos?|months?)\s*$/i.test(expLines[1]);

                if (isGrouped) {
                    expCompName = cleanOrg(expLines[0]);
                    for (let i = 2; i < expLines.length && i < 7; i++) {
                        const l = expLines[i];
                        if (/^(?:Tokyo|Bengaluru|Hyderabad|London|San Francisco|India|Japan|Remote|On-site|Hybrid)/i.test(l)) continue;
                        if (/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec|\d{4})\s*[-–—至~]/i.test(l)) continue;
                        if (/^(?:Full-time|Part-time|Contract|Internship)/i.test(l)) continue;
                        if (/^Skills:/i.test(l)) continue;
                        if (l.length > 2 && !expCompName.toLowerCase().includes(l.toLowerCase())) {
                            expRoleTitle = l;
                            break;
                        }
                    }
                } else {
                    expRoleTitle = expLines[0];
                    if (expLines[1]) {
                        expCompName = cleanOrg(expLines[1]);
                    }
                }
            }

            expSectionMonths = calculateTotalExperienceFromBlock(expText);
        }

        // 6. Current Company Determination (DOM Top-Card Right Panel & Experience First)
        let topCardOrg = '';
        const topCard = document.querySelector('[data-view-name="profile-top-card"], main section:first-of-type, .pv-top-card');
        if (topCard) {
            const orgCandidates = topCard.querySelectorAll([
                '.pv-text-details__right-panel li',
                '.pv-text-details__right-panel button',
                '.pv-text-details__right-panel a',
                '.pv-text-details__right-panel div',
                '.pv-text-details__right-panel span',
                '[data-field="experience_company_name"]',
                'button[aria-label*="Current company" i]',
                'a[href*="/company/"]',
                '.pv-top-card--experience-list li'
            ].join(', '));

            for (const el of orgCandidates) {
                const raw = (el.innerText || el.getAttribute('aria-label') || '').trim();
                const cleaned = cleanOrg(raw.split('\n')[0]);
                if (cleaned && cleaned.length > 1 && cleaned.length < 100) {
                    if (/^(?:institute|university|college|school|academy|vidyalaya|degree|education|connections|followers|verified|contact\s*info)$/i.test(cleaned)) continue;
                    if (/institute|university|college|school|academy|vidyalaya/i.test(cleaned) && !/folks|labs|technologies|solutions|services|pvt|ltd|inc|corp|software|systems|consulting/i.test(cleaned)) continue;
                    topCardOrg = cleaned;
                    break;
                }
            }
        }

        if (topCardOrg) {
            data.currentOrganization = topCardOrg;
        } else if (expCompName) {
            data.currentOrganization = expCompName;
        } else if (jsonLdOrg) {
            data.currentOrganization = jsonLdOrg;
        }
        data.company = data.currentOrganization;

        // 7. Contact Info Modal & Email Extraction
        let openedModal = false;
        let existingModal = document.querySelector('#artdeco-modal-outlet [role="dialog"], .artdeco-modal, .pv-contact-info, [data-test-modal]');
        
        if (!existingModal) {
            const contactLink = document.querySelector([
                '#top-card-text-details-contact-info',
                'a[href*="/overlay/contact-info/"]',
                'a[href*="contact-info"]',
                'a[id*="contact-info"]',
                '.pv-text-details__separator-link',
                'button[aria-label*="Contact info"]'
            ].join(', ')) || Array.from(document.querySelectorAll('a, button, span')).find(el => /contact\s*info/i.test((el.innerText || '').trim()));

            if (contactLink) {
                try {
                    contactLink.click();
                    openedModal = true;
                    for (let i = 0; i < 15; i++) {
                        await new Promise(r => setTimeout(r, 100));
                        existingModal = document.querySelector('#artdeco-modal-outlet [role="dialog"], .artdeco-modal, .pv-contact-info, [data-test-modal], .artdeco-modal__content');
                        if (existingModal && ((existingModal.innerText || '').includes('@') || existingModal.querySelector('a[href^="mailto:"]'))) {
                            break;
                        }
                    }
                } catch (_) {}
            }
        }

        if (existingModal) {
            parseContactFromModal(existingModal);
            if (openedModal) {
                try {
                    const closeBtn = document.querySelector('button[aria-label="Dismiss"], button[aria-label="Close"], .artdeco-modal__dismiss, [data-test-modal-close-btn]');
                    if (closeBtn) closeBtn.click();
                } catch (_) {}
            }
        }

        // Scoped check for mailto links & email regex (Contact Info modal + top card + #about only; never whole body)
        const scopedContactRoot = document.querySelector('#artdeco-modal-outlet, [role="dialog"], .pv-contact-info');
        const aboutSectionNode = document.querySelector('#about')?.closest('section');
        if (!data.email) {
            for (const root of [scopedContactRoot, aboutSectionNode, document.querySelector('.pv-text-details__left-panel')].filter(Boolean)) {
                const mailto = root.querySelector('a[href^="mailto:"]');
                if (mailto) {
                    const m = (mailto.getAttribute('href') || mailto.innerText || '').replace(/^mailto:/i, '').split('?')[0].trim();
                    if (m.includes('@') && !isGenericEmail(m)) { data.email = m; break; }
                }
            }
        }
        if (!data.email) {
            const scopedEmailTxt = ((scopedContactRoot?.innerText || '') + '\n' + (aboutSectionNode?.innerText || '')).trim();
            const mMatch = scopedEmailTxt.match(/[a-zA-Z0-9+_.-]+@[a-zA-Z0-9.-]+\.[a-zA-Z0-9-]{2,}/g) || [];
            for (const m of mMatch) {
                if (!isGenericEmail(m)) { data.email = m.trim(); break; }
            }
        }

        // 8. Phone extraction check (Contact Info modal + #about only)
        if (!data.phone) {
            for (const root of [scopedContactRoot, aboutSectionNode].filter(Boolean)) {
                const tel = root.querySelector('a[href^="tel:"]');
                if (tel) {
                    const p = (tel.getAttribute('href') || tel.innerText || '').replace(/^tel:/i, '').replace(/\s*\([^)]*\)/g, '').trim();
                    if (p.replace(/\D/g, '').length >= 7) { data.phone = p; break; }
                }
            }
        }
        if (!data.phone && aboutSectionNode) {
            const aboutPhoneMatch = (aboutSectionNode.innerText || '').match(/(?:phone|mobile|cell|contact|whatsapp|tel)[^\d+]{0,12}(\+?\d[\d\s().-]{8,16}\d)/i);
            if (aboutPhoneMatch) data.phone = aboutPhoneMatch[1].trim();
        }

        // 9. Experience Duration Parsing (Scoped strictly to Headline, About & Experience section — never sidebar/ads)
        let totalMonths = 0;
        const expTextScoped = (expSection?.innerText || '');
        const aboutTextScoped = (aboutSectionNode?.innerText || '');
        const scopedExpHeaderTxt = [data.rawHeadline || '', aboutTextScoped, expTextScoped].filter(Boolean).join('\n');

        // Layer 1: Check Explicit Mention in Headline / About / Experience ONLY
        const explicitExpPatterns = [
            /(?:overall|total|have|having|with)?\s*(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s*(?:of\s*)?(?:total\s*)?(?:experience|exp|in\s+software|as\s+a\s+\w+)/i,
            /(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)\s*(?:of\s*)?experience/i,
            /experience\s*[:=-]?\s*(\d+(?:\.\d+)?)\+?\s*(?:years?|yrs?)/i,
            /\b(\d+(?:\.\d+)?)\+?\s*(?:yrs?|years?)\s+exp\b/i
        ];
        for (const pat of explicitExpPatterns) {
            const m = scopedExpHeaderTxt.match(pat);
            if (m && parseFloat(m[1]) > 0 && parseFloat(m[1]) <= 40) {
                const expMonths = Math.round(parseFloat(m[1]) * 12);
                totalMonths = Math.max(totalMonths, expMonths);
            }
        }

        // Layer 2: Scoped DOM Experience Section
        if (expSectionMonths > 0) {
            totalMonths = Math.max(totalMonths, expSectionMonths);
        }

        // Layer 3: Re-parse scoped Experience section text if expSectionMonths was 0
        if (totalMonths === 0 && expTextScoped) {
            const months = calculateTotalExperienceFromBlock(expTextScoped);
            if (months > 0) totalMonths = Math.max(totalMonths, months);
        }

        // Layer 4: Earliest career year span within candidate's OWN Experience section
        if (earliestCareerYear < 9999 && earliestCareerYear <= currentYear) {
            const spanMonths = ((currentYear - earliestCareerYear) * 12) + (currentMonth - earliestCareerMonth) + 1;
            if (spanMonths > 0 && spanMonths <= 480) {
                if (totalMonths === 0 || (spanMonths - totalMonths) > 24) {
                    totalMonths = Math.max(totalMonths, spanMonths);
                }
            }
        }

        data.totalExperienceYears = totalMonths > 0 ? parseFloat((totalMonths / 12).toFixed(1)) : null;
        data.experience = data.totalExperienceYears;

        // 10. Skills Extractor (Strictly scoped to Skills section, Headline, About & Experience — never sidebar recommendations)
        const skillsSection = document.querySelector('#skills')?.closest('section');
        if (skillsSection) {
            const items = skillsSection.querySelectorAll('li, div[data-view-name="profile-component-entity"]');
            items.forEach(it => {
                const s = (it.querySelector('span[aria-hidden="true"], .hoverable-link-text')?.innerText || it.innerText || '').split('\n')[0].trim();
                if (s && s.length > 1 && s.length < 35 && !/show all|endorse|\+\d+/i.test(s)) {
                    const clean = s.replace(/^[•·\s]+/, '').trim();
                    if (clean && !data.skills.includes(clean)) data.skills.push(clean);
                }
            });
        }

        const masterSkills = ['HTML','CSS','JavaScript','TypeScript','React','React.js','Next.js','Vue','Angular','Redux','Tailwind CSS','Java','Spring','Spring Boot','Hibernate','Python','Django','Flask','FastAPI','Node.js','Express','Go','Golang','Rust','C#','.NET','C++','C','PHP','SQL','MySQL','PostgreSQL','MongoDB','Redis','Oracle','Cassandra','DynamoDB','Elasticsearch','Kafka','RabbitMQ','AWS','Azure','GCP','Docker','Kubernetes','Git','GitHub','Linux','AI','Machine Learning','Deep Learning','OpenAI','Japanese','JLPT N1','JLPT N2','JLPT N3','JLPT N4','JLPT N5'];
        const scopedSkillTextLower = [data.rawHeadline || '', aboutTextScoped, expTextScoped, skillsSection?.innerText || ''].join(' ').toLowerCase();
        masterSkills.forEach(sk => {
            const reg = new RegExp(`\\b${sk.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
            if (reg.test(scopedSkillTextLower) && !data.skills.some(s => s.toLowerCase() === sk.toLowerCase())) {
                data.skills.push(sk);
            }
        });
        data.skills = [...new Set(data.skills)].slice(0, 30);

        // 11. About
        const aboutEl = document.querySelector('#about')?.closest('section');
        if (aboutEl) {
            data.about = (aboutEl.innerText || '').replace(/^about\s*\n?/i, '').replace(/…see more|see less/gi, '').trim();
            data.summary = data.about;
        }

        // 12. Clean Dynamic Role Assignment (DOM Headline + Experience Title Priority; empty if not stated)
        let primaryRoleCandidate = extractCleanRole(data.rawHeadline || '', data.about, [], data.name);
        if (isInvalidHeadline(primaryRoleCandidate, data.name)) primaryRoleCandidate = '';
        if (expRoleTitle && !primaryRoleCandidate) {
            const cleanExp = extractCleanRole(expRoleTitle, '', [], data.name);
            if (cleanExp && cleanExp.length > 2 && !isInvalidHeadline(cleanExp, data.name)) {
                primaryRoleCandidate = cleanExp;
            } else if (expRoleTitle.length > 2 && !/full-time|part-time|contract/i.test(expRoleTitle) && !isInvalidHeadline(expRoleTitle, data.name)) {
                primaryRoleCandidate = expRoleTitle;
            }
        }
        if (!primaryRoleCandidate && jsonLdRole && !isInvalidHeadline(jsonLdRole, data.name)) {
            primaryRoleCandidate = jsonLdRole;
        }

        data.primaryRole = primaryRoleCandidate || '';
        data.role = data.primaryRole;
        data.headline = data.primaryRole;

        return data;
    }

    // ── Extract Flow (Fast Direct DOM Scraper + Auto-Fallback) ──────────────────────
    extractBtn && extractBtn.addEventListener('click', async () => {
        setExtractLoading(true);
        try {
            const activeTab = currentTab || (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
            const tabId = activeTab?.id;
            if (!tabId) {
                setExtractLoading(false);
                showToast('No active LinkedIn tab found. Please open a profile.', 'error');
                return;
            }

            // 1. Fast path: Direct DOM execution in the page context
            try {
                const results = await chrome.scripting.executeScript({
                    target: { tabId: tabId },
                    func: directExtractLinkedInDOM
                });
                if (results && results[0] && results[0].result && results[0].result.name) {
                    setExtractLoading(false);
                    onExtracted(results[0].result);
                    return;
                }
            } catch (scriptErr) {
                console.warn('Direct DOM scraper fallback triggered:', scriptErr);
            }

            // 2. Fallback path: Message content script
            sendExtractMessage(tabId, async (resp, err) => {
                setExtractLoading(false);
                if (resp && resp.status === 'success' && resp.data && resp.data.name) {
                    onExtracted(resp.data);
                } else {
                    showToast(err || 'Please refresh this LinkedIn tab (F5) and try again.', 'error');
                }
            });
        } catch (e) {
            setExtractLoading(false);
            showToast(e?.message || 'Extraction failed. Please refresh the page.', 'error');
        }
    });

    function onExtracted(data) {
        extractedData = data;
        renderProfile(data);
        showSubState(postExtractState);

        // First, if it already had a status from AI parsing (sidebar flow)
        if (data.status && data.status !== 'New') {
            showToast('This candidate is already in the candidates page!', 'info');
            if (saveBtnText) saveBtnText.textContent = 'Update Candidate';
            return;
        }

        // If local DOM scraping (popup flow), we need to ask backend if URL exists
        const lnUrl = data.profileUrl || data.linkedinUrl;
        if (lnUrl) {
            chrome.runtime.sendMessage({ action: 'CHECK_DUPLICATE', linkedinUrl: lnUrl }, (resp) => {
                if (resp && resp.status === 'success' && resp.data) {
                    // Backend found the candidate!
                    const existing = resp.data;
                    extractedData.id = existing.id;
                    extractedData.status = existing.status;
                    if (existing.email && !extractedData.email) extractedData.email = existing.email;
                    showToast('This candidate is already in the candidates page!', 'info');
                    if (saveBtnText) saveBtnText.textContent = 'Update Candidate';
                } else {
                    showToast('Profile extracted successfully!', 'success');
                }
            });
        } else {
            showToast('Profile extracted successfully!', 'success');
        }
    }

    reExtractBtn && reExtractBtn.addEventListener('click', () => {
        extractedData = null;
        showSubState(preExtractState);
    });

    // ── Direct Save Helper (Auto-detects Existing Candidate for PUT Update) ──
    async function directSaveCandidate(profileData) {
        const storage = await chrome.storage.local.get(['jwt_token']);
        const token = storage.jwt_token || '';

        const lnUrl = profileData.profileUrl || profileData.linkedinUrl || '';
        let existingId = profileData.id;
        let existingEmail = profileData.email;

        let apiBase = 'https://recruitai-backend-bvo0.onrender.com/api';
        try {
            if (storage && storage.backend_url) {
                apiBase = String(storage.backend_url).replace(/\/+$/, '') + '/api';
            }
        } catch (_) {}

        // If no ID yet, check if candidate already exists in backend by LinkedIn URL
        if (!existingId && lnUrl) {
            try {
                const checkRes = await fetch(`${apiBase}/candidates/check-duplicate?linkedinUrl=${encodeURIComponent(lnUrl)}`, {
                    headers: token ? { 'Authorization': `Bearer ${token}` } : {}
                });
                if (checkRes.ok) {
                    const existing = await checkRes.json();
                    if (existing && existing.id) {
                        existingId = existing.id;
                        if (existing.email) existingEmail = existing.email;
                    }
                }
            } catch (e) {
                console.warn('Duplicate check skipped:', e);
            }
        }

        // If still no ID, match only by real email (never by name alone)
        const realProfileEmail = (profileData.email && !profileData.email.startsWith('linkedin-')) ? profileData.email : '';
        if (!existingId && realProfileEmail) {
            try {
                const searchRes = await fetch(`${apiBase}/candidates/search?search=${encodeURIComponent(realProfileEmail)}`, {
                    headers: token ? { 'Authorization': `Bearer ${token}` } : {}
                });
                if (searchRes.ok) {
                    const searchResults = await searchRes.json();
                    const match = searchResults.content?.find(c =>
                        c.email && c.email.toLowerCase() === realProfileEmail.toLowerCase()
                    );
                    if (match && match.id) {
                        existingId = match.id;
                        if (match.email) existingEmail = match.email;
                    }
                }
            } catch (e) {}
        }

        const cleanName = (profileData.name || '').trim();
        if (!cleanName || /^(linkedin|linkedin member|feed|home|notifications|messaging|jobs|my network)$/i.test(cleanName)) {
            throw new Error('Could not extract a valid candidate name from this LinkedIn profile.');
        }

        const isUpdate = !!existingId;
        const targetUrl = isUpdate
            ? `${apiBase}/candidates/${existingId}`
            : `${apiBase}/candidates`;

        const finalEmail = (realProfileEmail && realProfileEmail.includes('@'))
            ? realProfileEmail
            : (existingEmail && existingEmail.includes('@') && !existingEmail.startsWith('linkedin-'))
                ? existingEmail
                : '';

        const finalExperience = (profileData.totalExperienceYears !== undefined && profileData.totalExperienceYears !== null)
            ? profileData.totalExperienceYears
            : (profileData.experience !== undefined && profileData.experience !== null ? profileData.experience : null);

        const payload = {
            id: existingId || undefined,
            name: cleanName,
            email: finalEmail,
            phone: profileData.phone || '',
            role: profileData.primaryRole || profileData.role || profileData.headline || '',
            company: profileData.company || profileData.currentOrganization || '',
            currentOrganization: profileData.currentOrganization || profileData.company || '',
            skills: profileData.skills || [],
            languageSkills: profileData.languages || profileData.languageSkills || [],
            education: profileData.education || [],
            experience: finalExperience,
            locality: profileData.locality || profileData.location || '',
            country: profileData.country || '',
            summary: profileData.summary || profileData.about || '',
            linkedinUrl: lnUrl,
            source: 'LinkedIn Extension'
        };

        const headers = { 'Content-Type': 'application/json' };
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const ctrl = new AbortController();
        const timeoutId = setTimeout(() => ctrl.abort(), 60000);

        let res;
        try {
            res = await fetch(targetUrl, {
                method: isUpdate ? 'PUT' : 'POST',
                headers,
                body: JSON.stringify(payload),
                signal: ctrl.signal
            });
        } catch (fetchErr) {
            clearTimeout(timeoutId);
            if (fetchErr && fetchErr.name === 'AbortError') {
                throw new Error('Save timed out after 60s (backend may be waking up, please retry).');
            }
            throw fetchErr;
        }
        clearTimeout(timeoutId);

        if (!res.ok) {
            if (res.status === 401 || res.status === 403) {
                throw new Error('Authentication required: Please log in to RecruitAI web dashboard to sync your session.');
            }
            const errorText = await res.text();
            throw new Error(`API Error (${res.status}): ${errorText}`);
        }
        return await res.json();
    }

    // ── Save Flow ────────────────────────────────────────────────
    saveBtn && saveBtn.addEventListener('click', async () => {
        if (!extractedData) return;
        setSaveLoading(true);

        try {
            chrome.runtime.sendMessage({ action: 'SAVE_CANDIDATE', data: extractedData }, async (resp) => {
                if (chrome.runtime.lastError || !resp || resp.status !== 'success') {
                    console.warn('Background save message failed, attempting direct save...', chrome.runtime.lastError || resp);
                    try {
                        const saved = await directSaveCandidate(extractedData);
                        setSaveLoading(false);
                        savedCandidateId = saved?.id;
                        savedName.textContent = `"${extractedData.name}" has been added to your CRM.`;
                        showSubState(savedState);
                        showToast('Candidate saved!', 'success');
                        return;
                    } catch (directErr) {
                        setSaveLoading(false);
                        console.error('Direct save error:', directErr);
                        showToast(directErr.message || 'Failed to save candidate.', 'error');
                        return;
                    }
                }
                setSaveLoading(false);
                savedCandidateId = resp.data?.id;
                savedName.textContent = `"${extractedData.name}" has been added to your CRM.`;
                showSubState(savedState);
                showToast('Candidate saved!', 'success');
            });
        } catch (outerErr) {
            try {
                const saved = await directSaveCandidate(extractedData);
                setSaveLoading(false);
                savedCandidateId = saved?.id;
                savedName.textContent = `"${extractedData.name}" has been added to your CRM.`;
                showSubState(savedState);
                showToast('Candidate saved!', 'success');
            } catch (err) {
                setSaveLoading(false);
                showToast(err.message || 'Failed to save candidate.', 'error');
            }
        }
    });

    viewInCrmBtn && viewInCrmBtn.addEventListener('click', () => {
        const url = savedCandidateId
            ? `${appBaseUrl}/candidates?id=${savedCandidateId}`
            : `${appBaseUrl}/candidates`;
        chrome.tabs.create({ url });
    });

    extractAnotherBtn && extractAnotherBtn.addEventListener('click', () => {
        extractedData = null;
        savedCandidateId = null;
        showSubState(preExtractState);
    });

});

