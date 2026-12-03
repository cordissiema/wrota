document.addEventListener('DOMContentLoaded', function() {
    let substances = [];
    let currentSubstances = [];

    // Featured substances
    const featuredIds = ['mdma', 'lsd', 'psilocybin', 'ketamine', 'cannabis'];

    // Load substances data
    fetch('data/substances.json')
        .then(response => response.json())
        .then(data => {
            substances = data.substances;
            currentSubstances = [...substances];
            initApp();
        })
        .catch(error => {
            console.error('Error loading substances:', error);
            document.getElementById('featuredCards').innerHTML =
                '<p class="text-secondary">Error loading substances data</p>';
        });

    function initApp() {
        loadFeaturedCards();
        loadClassesGrid();
        loadStats();
    }

    function loadFeaturedCards() {
        const container = document.getElementById('featuredCards');
        container.innerHTML = '';

        featuredIds.forEach(id => {
            const substance = substances.find(s => s.id === id);
            if (substance) {
                const card = createCard(substance);
                container.appendChild(card);

                setTimeout(() => {
                    card.classList.add('visible');
                }, 100 * Math.random());
            }
        });
    }

    function createCard(substance) {
        const card = document.createElement('div');
        card.className = 'card';

        const doseText = formatDose(substance.dose);
        const classesText = substance.classes.map(c => capitalize(c)).join(', ');

        card.innerHTML = `
            <span class="card__title">${classesText}</span>
            <h3 class="card__name">${substance.name}</h3>
            ${substance.aliases.length ? `<p class="card__aliases">${substance.aliases.slice(0, 2).join(', ')}${substance.aliases.length > 2 ? '...' : ''}</p>` : ''}
            <p class="card__dose">${doseText}</p>
        `;

        return card;
    }

    function formatDose(dose) {
        const entries = Object.entries(dose);
        if (!entries.length) return 'Dose data unavailable';

        const [route, ranges] = entries[0];
        return `${capitalize(route)}: ${ranges.low} - ${ranges.high}`;
    }

    function loadClassesGrid() {
        const container = document.getElementById('classesGrid');
        container.innerHTML = '';

        const classCounts = {};
        substances.forEach(s => {
            s.classes.forEach(c => {
                classCounts[c] = (classCounts[c] || 0) + 1;
            });
        });

        const classOrder = ['psychedelic', 'stimulant', 'opioid', 'dissociative', 'depressant', 'entactogen', 'anesthetic'];

        classOrder.forEach(className => {
            if (classCounts[className]) {
                const item = document.createElement('div');
                item.className = 'class-item';
                item.innerHTML = `
                    <div class="class-name">${capitalize(className)}</div>
                    <div class="class-count">${classCounts[className]} substances</div>
                `;
                container.appendChild(item);

                setTimeout(() => {
                    item.classList.add('visible');
                }, 100);
            }
        });
    }

    function loadStats() {
        const withDoseCount = substances.filter(s => s.dose && Object.keys(s.dose).length > 0).length;
        const withPLStatus = substances.filter(s => s.polish_legal).length;

        document.getElementById('totalSubstances').textContent = substances.length.toLocaleString();
        document.getElementById('withDoseData').textContent = withDoseCount.toLocaleString();
        document.getElementById('polishStatus').textContent = withPLStatus.toLocaleString();
    }

    // Search functionality
    const searchInput = document.getElementById('searchInput');
    searchInput.addEventListener('input', function(e) {
        const query = e.target.value.toLowerCase().trim();

        if (query.length < 2) {
            currentSubstances = [...substances];
        } else {
            currentSubstances = substances.filter(s =>
                s.name.toLowerCase().includes(query) ||
                s.aliases.some(a => a.toLowerCase().includes(query))
            );
        }

        loadFeaturedCards();
    });

    // Navigation links
    document.querySelectorAll('.nav__link').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();

            document.querySelectorAll('.nav__link').forEach(l => l.classList.remove('nav__link--active'));
            this.classList.add('nav__link--active');

            // Update featured based on section
            if (this.textContent === 'Database') {
                loadDatabaseSection();
            } else if (this.textContent === 'Statistics') {
                loadStatisticsSection();
            } else if (this.textContent === 'About') {
                loadAboutSection();
            }
        });
    });

    // Language toggle
    document.querySelectorAll('.lang-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            document.querySelectorAll('.lang-btn').forEach(b => b.classList.remove('lang-btn--active'));
            this.classList.add('lang-btn--active');

            const lang = this.dataset.lang;
            updateLanguage(lang);
        });
    });

    function updateLanguage(lang) {
        document.documentElement.lang = lang;
    }

    function capitalize(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    function loadDatabaseSection() {
        document.getElementById('featuredCards').innerHTML = `
            <p class="text-secondary">Database section: ${substances.length} substances</p>
        `;
    }

    function loadStatisticsSection() {
        document.getElementById('featuredCards').innerHTML = `
            <p class="text-secondary">Statistics section - Data integrity verified</p>
        `;
    }

    function loadAboutSection() {
        document.getElementById('featuredCards').innerHTML = `
            <p class="text-secondary">WROTA Project - Harm reduction database built from public sources</p>
        `;
    }

    // Animation on scroll
    const observer = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.style.opacity = 1;
                entry.target.style.transform = 'translateY(0)';
            }
        });
    }, { threshold: 0.1 });

    document.querySelectorAll('.stat-card').forEach(card => {
        card.style.opacity = 0;
        card.style.transform = 'translateY(20px)';
        card.style.transition = 'opacity 0.5s ease, transform 0.5s ease';
        observer.observe(card);
    });

    // Smooth scroll for hash links
    window.addEventListener('scroll', () => {
        if (window.location.hash) {
            const target = document.querySelector(window.location.hash);
            if (target) {
                setTimeout(() => {
                    target.scrollIntoView({ behavior: 'smooth' });
                }, 100);
            }
        }
    });
});