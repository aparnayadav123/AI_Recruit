/**
 * Service Worker for API Communication
 */

const PROD_BACKEND = 'https://recruitai-backend-bvo0.onrender.com';
const PROD_APP_URL = 'https://ai-recruit-eight.vercel.app';

async function getApiBaseUrl() {
    try {
        const storage = await chrome.storage.local.get(['backend_url']);
        if (storage && storage.backend_url) {
            return String(storage.backend_url).replace(/\/+$/, '') + '/api';
        }
    } catch (e) {}
    return PROD_BACKEND + '/api';
}

function fetchWithTimeout(url, opts = {}, timeoutMs = 60000) {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    return fetch(url, { ...opts, signal: ctrl.signal })
        .then(res => { clearTimeout(timer); return res; })
        .catch(err => {
            clearTimeout(timer);
            if (err && err.name === 'AbortError') {
                throw new Error(`Request timed out after ${timeoutMs / 1000}s. (Backend may be waking up, please retry)`);
            }
            throw err;
        });
}

async function fetchWithFallback(pathAndQuery, opts = {}, timeoutMs = 60000) {
    const primaryBase = await getApiBaseUrl();
    const primaryUrl = `${primaryBase}${pathAndQuery}`;
    try {
        return await fetchWithTimeout(primaryUrl, opts, timeoutMs);
    } catch (err) {
        const fallbackUrl = `${PROD_BACKEND}/api${pathAndQuery}`;
        if (primaryUrl !== fallbackUrl) {
            console.warn(`Primary URL ${primaryUrl} failed (${err.message}). Retrying fallback ${fallbackUrl}...`);
            return await fetchWithTimeout(fallbackUrl, opts, timeoutMs);
        }
        throw err;
    }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'SAVE_CANDIDATE') {
        saveToCRM(request.data)
            .then(result => sendResponse({ status: 'success', data: result }))
            .catch(error => sendResponse({ status: 'error', message: error.message || 'Failed to save' }));
        return true; // async response
    }
    
    if (request.action === 'PARSE_PROFILE') {
        parseProfileAI(request.text)
            .then(result => sendResponse({ status: 'success', data: result }))
            .catch(error => sendResponse({ status: 'error', message: error.message || 'AI Parsing failed' }));
        return true;
    }

    if (request.action === 'CHECK_DUPLICATE') {
        checkDuplicate(request.linkedinUrl)
            .then(result => sendResponse({ status: 'success', data: result }))
            .catch(error => sendResponse({ status: 'error', message: error.message || 'Duplicate check failed' }));
        return true;
    }
});

async function checkDuplicate(linkedinUrl) {
    try {
        const storage = await chrome.storage.local.get(['jwt_token']);
        const token = storage.jwt_token || '';
        const res = await fetchWithFallback(`/candidates/check-duplicate?linkedinUrl=${encodeURIComponent(linkedinUrl)}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        }, 8000);

        if (!res.ok) {
            if (res.status === 404) return null;
            return null;
        }
        return await res.json();
    } catch (e) {
        console.warn('Duplicate check warning:', e);
        return null; // Non-fatal: allow save to proceed even if duplicate check fails
    }
}

async function parseProfileAI(text) {
    const storage = await chrome.storage.local.get(['jwt_token']);
    const token = storage.jwt_token;

    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetchWithFallback(`/ats/parse-profile`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: text, source: 'LINKEDIN_DYNAMIC' })
    });

    if (!res.ok) throw new Error('AI Parsing failed: ' + await res.text());
    return await res.json();
}

// Sync token (and optionally the backend URL) from the Web App.
chrome.runtime.onMessageExternal.addListener((request, sender, sendResponse) => {
    if (request.action === 'SYNC_TOKEN') {
        const toStore = { jwt_token: request.token };
        if (request.backendUrl) toStore.backend_url = request.backendUrl;
        chrome.storage.local.set(toStore, () => {
            console.log('🔑 JWT Token synced from web app');
            sendResponse({ status: 'success' });
        });
        return true;
    }
});

async function saveToCRM(profileData) {
    // 1. Get JWT from storage
    const storage = await chrome.storage.local.get(['jwt_token']);
    const token = storage.jwt_token || '';

    let candidateId = null;
    let initialCandidate = null;

    if (profileData.status && profileData.status !== 'New' && profileData.id) {
        candidateId = profileData.id;
        initialCandidate = profileData;
    }

    // 2. UPLOAD RESUME IF PRESENT
    if (profileData.hasResume && profileData.resumeData) {
        console.log('📄 Uploading Resume...');
        const blob = dataURLtoBlob(profileData.resumeData);
        const formData = new FormData();
        formData.append('file', blob, profileData.resumeName);
        formData.append('source', 'LinkedIn Extension');

        try {
            const tokenPayload = JSON.parse(atob(token.split('.')[1]));
            const fullName = tokenPayload.name || tokenPayload.sub || 'LinkedIn Agent';
            formData.append('assignedBy', fullName.split(' ')[0]);
        } catch (e) {
            formData.append('assignedBy', 'LinkedIn');
        }

        const uploadRes = await fetchWithFallback(`/resumes/upload`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`
            },
            body: formData
        });

        if (!uploadRes.ok) {
            const err = await uploadRes.text();
            throw new Error(`Resume Upload Failed: ${err}`);
        }

        initialCandidate = await uploadRes.json();
        candidateId = initialCandidate.id;
        console.log('✅ Resume Uploaded. Candidate Created:', candidateId);
    } else {
        // LinkedIn URL / Name / Email based lookup fallback if candidate exists
        if (!candidateId && (profileData.linkedinUrl || profileData.profileUrl)) {
            try {
                const dup = await checkDuplicate(profileData.linkedinUrl || profileData.profileUrl);
                if (dup && dup.id) {
                    candidateId = dup.id;
                    initialCandidate = dup;
                    console.log('🔄 Found existing candidate by LinkedIn URL:', candidateId);
                }
            } catch (e) {}
        }

        if (!candidateId && profileData.email && !profileData.email.startsWith('linkedin-')) {
            try {
                const searchRes = await fetchWithFallback(`/candidates/search?search=${encodeURIComponent(profileData.email)}`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                }, 8000);
                if (searchRes.ok) {
                    const searchResults = await searchRes.json();
                    const match = searchResults.content?.find(c =>
                        c.email && c.email.toLowerCase() === profileData.email.toLowerCase()
                    );
                    if (match) {
                        initialCandidate = match;
                        candidateId = initialCandidate.id;
                        console.log('🔄 Found existing candidate by email:', candidateId);
                    }
                }
            } catch (e) {
                console.warn('Existing candidate lookup skipped:', e);
            }
        }
    }

    const resolvedName = (profileData.name || initialCandidate?.name || '').trim();
    if (!resolvedName || /^(linkedin|linkedin member|feed|home|notifications|messaging|jobs|my network)$/i.test(resolvedName)) {
        throw new Error('Could not read a valid candidate name from this LinkedIn profile.');
    }

    const rawEmail = (profileData.email && !profileData.email.startsWith('linkedin-')) ? profileData.email.trim() : '';
    const existingEmail = (initialCandidate?.email && !initialCandidate.email.startsWith('linkedin-')) ? initialCandidate.email.trim() : '';
    const resolvedExperience = (profileData.totalExperienceYears !== undefined && profileData.totalExperienceYears !== null)
        ? profileData.totalExperienceYears
        : (profileData.experience !== undefined && profileData.experience !== null
            ? profileData.experience
            : (initialCandidate?.experience ?? null));

    // 3. PREPARE FINAL PAYLOAD (Exact LinkedIn data only — leave unstated fields blank)
    const payload = {
        ...(initialCandidate || {}),
        id: candidateId,
        name: resolvedName,
        email: rawEmail || existingEmail || '',
        phone: profileData.phone || initialCandidate?.phone || '',
        role: profileData.primaryRole || profileData.role || profileData.headline || initialCandidate?.role || '',
        company: profileData.company || initialCandidate?.company || '',
        currentOrganization: profileData.currentOrganization || profileData.company || initialCandidate?.currentOrganization || '',
        skills: (profileData.skills && profileData.skills.length > 0) ? profileData.skills : (initialCandidate?.skills || []),
        languageSkills: (profileData.languages && profileData.languages.length > 0)
            ? profileData.languages
            : (profileData.languageSkills && profileData.languageSkills.length > 0)
                ? profileData.languageSkills
                : (initialCandidate?.languageSkills || []),
        experience: resolvedExperience,
        industry: profileData.industry || initialCandidate?.industry || '',
        country: profileData.country || initialCandidate?.country || '',
        locality: profileData.locality || profileData.location || initialCandidate?.locality || '',
        education: (profileData.education && profileData.education.length > 0)
            ? profileData.education
            : (initialCandidate?.education || []),
        postalCode: profileData.postalCode || initialCandidate?.postalCode || '',
        japaneseLanguageProficiency: profileData.japaneseLanguageProficiency || initialCandidate?.japaneseLanguageProficiency || '',
        currentSalary: profileData.currentSalary || initialCandidate?.currentSalary || '',
        salaryExpectation: profileData.salaryExpectation || initialCandidate?.salaryExpectation || '',
        noticePeriod: (profileData.noticePeriod !== undefined && profileData.noticePeriod !== null && profileData.noticePeriod !== '' && Number(profileData.noticePeriod) > 0)
            ? Number(profileData.noticePeriod)
            : (initialCandidate?.noticePeriod ?? null),
        relevantExperience: (profileData.relevantExperience !== undefined && profileData.relevantExperience !== null && profileData.relevantExperience !== '' && Number(profileData.relevantExperience) > 0)
            ? Number(profileData.relevantExperience)
            : (initialCandidate?.relevantExperience ?? null),
        visaType: profileData.visaType || initialCandidate?.visaType || '',
        summary: profileData.summary || initialCandidate?.summary || '',
        linkedinUrl: profileData.profileUrl || profileData.linkedinUrl || initialCandidate?.linkedinUrl || '',
        hotlist: (profileData.hotlist === "true" || profileData.hotlist === true) ? "true" : (initialCandidate?.hotlist || ''),
        source: initialCandidate?.source || 'LinkedIn Extension',
        updatedAt: new Date().toISOString()
    };

    try {
        const tokenPayload = JSON.parse(atob(token.split('.')[1]));
        const fullName = tokenPayload.name || tokenPayload.sub || 'LinkedIn Agent';
        payload.assignedBy = fullName.split(' ')[0];
    } catch (e) {
        payload.assignedBy = payload.assignedBy || 'LinkedIn';
    }

    console.log('📡 Sending/Updating Candidate Payload:', payload);

    // 4. CREATE OR UPDATE CANDIDATE
    const requestHeaders = { 'Content-Type': 'application/json' };
    if (token) requestHeaders['Authorization'] = `Bearer ${token}`;

    let response;
    if (candidateId) {
        response = await fetchWithFallback(`/candidates/${candidateId}`, {
            method: 'PUT',
            headers: requestHeaders,
            body: JSON.stringify(payload)
        });
    } else {
        response = await fetchWithFallback(`/candidates`, {
            method: 'POST',
            headers: requestHeaders,
            body: JSON.stringify(payload)
        });
    }

    if (!response.ok) {
        if (response.status === 401 || response.status === 403) {
            throw new Error(`Authentication required: Please log in to RecruitAI at ${PROD_APP_URL || 'your dashboard'} to sync your session.`);
        }
        const errorText = await response.text();
        throw new Error(`API Error: ${response.status} - ${errorText}`);
    }

    return await response.json();
}

function dataURLtoBlob(dataurl) {
    try {
        var arr = dataurl.split(','), mime = arr[0].match(/:(.*?);/)[1],
            bstr = atob(arr[1]), n = bstr.length, u8arr = new Uint8Array(n);
        while (n--) {
            u8arr[n] = bstr.charCodeAt(n);
        }
        return new Blob([u8arr], { type: mime });
    } catch (e) {
        console.error("Blob conversion failed", e);
        throw new Error("Failed to process file data.");
    }
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
    if (request.action === 'GET_STATUS') {
        chrome.storage.local.get(['jwt_token', 'backend_url'], (r) => {
            sendResponse({ hasToken: !!r.jwt_token, backendUrl: r.backend_url || null });
        });
        return true;
    }
    if (request.action === 'CLEAR_TOKEN') {
        chrome.storage.local.remove(['jwt_token', 'backend_url'], () => sendResponse({ status: 'cleared' }));
        return true;
    }
});
