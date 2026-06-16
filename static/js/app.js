// State Management
let allReleaseNotes = [];
let filteredNotes = [];
let currentCategory = 'all';
let searchQuery = '';

// DOM Elements
const refreshBtn = document.getElementById('refresh-btn');
const refreshIcon = refreshBtn.querySelector('.spinner-icon');
const searchInput = document.getElementById('search-input');
const filterTabs = document.querySelectorAll('.filter-tab');
const feedContainer = document.getElementById('feed-container');
const loader = document.getElementById('loader');
const errorMessage = document.getElementById('error-message');
const errorText = document.getElementById('error-text');
const retryBtn = document.getElementById('retry-btn');
const emptyState = document.getElementById('empty-state');
const resetFiltersBtn = document.getElementById('reset-filters-btn');

// Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextarea = document.getElementById('tweet-textarea');
const charCounter = document.getElementById('char-counter');
const charProgressBar = document.getElementById('char-progress-bar');
const charWarning = document.getElementById('char-warning');
const shareSubmitBtn = document.getElementById('share-submit-btn');
const closeModalBtn = document.getElementById('close-modal-btn');
const cancelModalBtn = document.getElementById('cancel-modal-btn');

// SVG Dash Array for Circular Progress (radius=10, 2 * pi * r = 62.83)
const MAX_TWEET_LEN = 280;
const CIRCLE_CIRCUMFERENCE = 62.83;

/* ==========================================================================
   INITIALIZATION & EVENT LISTENERS
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
    // Fetch initial notes
    loadReleaseNotes(false);

    // Event: Refresh
    refreshBtn.addEventListener('click', () => {
        loadReleaseNotes(true);
    });

    // Event: Search Input
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        applyFilters();
    });

    // Event: Filter Tabs
    filterTabs.forEach(tab => {
        tab.addEventListener('click', (e) => {
            // Update active tab styling
            filterTabs.forEach(t => {
                t.classList.remove('active');
                t.setAttribute('aria-selected', 'false');
            });
            e.target.classList.add('active');
            e.target.setAttribute('aria-selected', 'true');

            // Apply category filter
            currentCategory = e.target.getAttribute('data-category');
            applyFilters();
        });
    });

    // Event: Error Retry
    retryBtn.addEventListener('click', () => {
        loadReleaseNotes(true);
    });

    // Event: Reset Filters
    resetFiltersBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        
        // Reset tabs to 'all'
        filterTabs.forEach(t => {
            t.classList.remove('active');
            t.setAttribute('aria-selected', 'false');
        });
        const allTab = document.getElementById('filter-all');
        allTab.classList.add('active');
        allTab.setAttribute('aria-selected', 'true');
        
        currentCategory = 'all';
        applyFilters();
    });

    // Modal Events
    closeModalBtn.addEventListener('click', closeTweetModal);
    cancelModalBtn.addEventListener('click', closeTweetModal);
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });

    // Textarea typing check
    tweetTextarea.addEventListener('input', updateCharCount);

    // Post to X Web Intent
    shareSubmitBtn.addEventListener('click', submitTweetToX);
});

/* ==========================================================================
   DATA FETCHING & RENDERING
   ========================================================================== */
async function loadReleaseNotes(forceRefresh = false) {
    showState('loading');
    if (forceRefresh) {
        refreshIcon.classList.add('spinning');
        refreshBtn.disabled = true;
    }

    try {
        const url = `/api/release-notes${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        
        if (!response.ok) {
            throw new Error(`Server returned status: ${response.status}`);
        }
        
        const result = await response.json();
        
        if (result.status === 'success') {
            allReleaseNotes = result.data;
            applyFilters();
        } else {
            throw new Error(result.message || 'Unknown server error');
        }
    } catch (error) {
        console.error('Error loading release notes:', error);
        errorText.textContent = `Error details: ${error.message}`;
        showState('error');
    } finally {
        if (forceRefresh) {
            refreshIcon.classList.remove('spinning');
            refreshBtn.disabled = false;
        }
    }
}

function renderCards(notes) {
    feedContainer.innerHTML = '';
    
    notes.forEach(note => {
        const card = document.createElement('article');
        card.className = 'release-card';
        card.setAttribute('data-cat', note.category.toLowerCase());
        card.setAttribute('id', note.id);

        const categoryClass = getBadgeClass(note.category);
        
        card.innerHTML = `
            <div class="card-header">
                <span class="release-date">${note.date}</span>
                <span class="badge ${categoryClass}">${note.category}</span>
            </div>
            <div class="card-body">
                ${note.content}
            </div>
            <div class="card-footer">
                <button class="btn btn-secondary btn-icon tweet-btn" aria-label="Share this update on X">
                    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
                        <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
                    </svg>
                    <span>Share Update</span>
                </button>
            </div>
        `;

        // Event listener for this specific card's Tweet button
        const btn = card.querySelector('.tweet-btn');
        btn.addEventListener('click', () => openTweetModal(note));

        feedContainer.appendChild(card);
    });
}

function getBadgeClass(category) {
    const cat = category.toLowerCase();
    if (cat.includes('feature')) return 'badge-feature';
    if (cat.includes('issue')) return 'badge-issue';
    if (cat.includes('change')) return 'badge-change';
    if (cat.includes('deprecat')) return 'badge-deprecated';
    return 'badge-update';
}

/* ==========================================================================
   FILTERING LOGIC
   ========================================================================== */
function applyFilters() {
    filteredNotes = allReleaseNotes.filter(note => {
        // Category Filter
        const noteCat = note.category.toLowerCase();
        const matchesCategory = (currentCategory === 'all') || 
                                (currentCategory === 'feature' && noteCat.includes('feature')) ||
                                (currentCategory === 'change' && noteCat.includes('change')) ||
                                (currentCategory === 'issue' && noteCat.includes('issue')) ||
                                (currentCategory === 'deprecated' && noteCat.includes('deprecat'));

        // Search Filter (checks date, category and plain text contents)
        const textContent = (note.plain_text || '').toLowerCase();
        const dateContent = (note.date || '').toLowerCase();
        const catContent = (note.category || '').toLowerCase();
        
        const matchesSearch = !searchQuery || 
                              textContent.includes(searchQuery) || 
                              dateContent.includes(searchQuery) ||
                              catContent.includes(searchQuery);

        return matchesCategory && matchesSearch;
    });

    if (filteredNotes.length === 0) {
        showState('empty');
    } else {
        renderCards(filteredNotes);
        showState('feed');
    }
}

function showState(state) {
    loader.classList.add('hidden');
    errorMessage.classList.add('hidden');
    feedContainer.classList.add('hidden');
    emptyState.classList.add('hidden');

    if (state === 'loading') {
        loader.classList.remove('hidden');
    } else if (state === 'error') {
        errorMessage.classList.remove('hidden');
    } else if (state === 'empty') {
        emptyState.classList.remove('hidden');
    } else if (state === 'feed') {
        feedContainer.classList.remove('hidden');
    }
}

/* ==========================================================================
   MODAL & TWITTER/X INTEGRATION
   ========================================================================== */
function openTweetModal(note) {
    tweetTextarea.value = note.suggested_tweet;
    updateCharCount();
    
    // Show Modal
    tweetModal.classList.remove('hidden');
    document.body.style.overflow = 'hidden'; // Lock background scroll
    
    // Focus textarea
    setTimeout(() => tweetTextarea.focus(), 100);
}

function closeTweetModal() {
    tweetModal.classList.add('hidden');
    document.body.style.overflow = ''; // Unlock background scroll
}

function updateCharCount() {
    const len = tweetTextarea.value.length;
    charCounter.textContent = `${len} / ${MAX_TWEET_LEN}`;

    // Calculate circular progress offset
    const percentage = Math.min(len, MAX_TWEET_LEN) / MAX_TWEET_LEN;
    const dashOffset = CIRCLE_CIRCUMFERENCE * (1 - percentage);
    charProgressBar.style.strokeDashoffset = dashOffset;

    // Apply color indicators depending on threshold
    const remaining = MAX_TWEET_LEN - len;
    
    // Reset classes
    charCounter.className = '';
    charProgressBar.className.baseVal = '';
    charWarning.classList.add('hidden');
    shareSubmitBtn.disabled = false;

    if (remaining < 0) {
        // Exceeded
        charCounter.classList.add('danger');
        charProgressBar.classList.add('danger');
        charWarning.classList.remove('hidden');
        shareSubmitBtn.disabled = true;
    } else if (remaining <= 30) {
        // Warning (close to limit)
        charCounter.classList.add('warning');
        charProgressBar.classList.add('warning');
    }
}

function submitTweetToX() {
    const text = tweetTextarea.value;
    if (text.length > MAX_TWEET_LEN) {
        return; // Button is disabled anyway, but safety check
    }

    const encodedText = encodeURIComponent(text);
    const intentUrl = `https://x.com/intent/tweet?text=${encodedText}`;
    
    // Open X in new window
    window.open(intentUrl, '_blank', 'width=600,height=400,resizable=yes');
    
    // Close modal
    closeTweetModal();
}
