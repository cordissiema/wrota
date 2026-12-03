document.addEventListener('DOMContentLoaded', function() {
    let allSubstances = [];
    let filteredSubstances = [];
    const ITEMS_PER_PAGE = 50;
    let currentPage = 1;

    const filters = {
        class: '',
        hasDose: false,
        hasPL: false
    };

    fetch('data/substances.json')
        .then(response => response.json())
        .then(data => {
            allSubstances = data.substances.sort((a, b) => a.name.localeCompare(b.name));
            filteredSubstances = [...allSubstances];
            initDatabase();
        })
        .catch(error => {
            console.error('Error loading substances:', error);
            document.getElementById('tablesSection').innerHTML =
                '<p class="text-secondary">Error loading database</p>';
        });

    function initDatabase() {
        renderStats();
        renderFilterBar();
        renderSubstances();
        renderPagination();
    }

    function renderStats() {
        document.getElementById('dbTotal').textContent = allSubstances.length;
        document.getElementById('dbDose').textContent =
            allSubstances.filter(s => s.dose && Object.keys(s.dose).length > 0).length;
        document.getElementById('dbPL').textContent =
            allSubstances.filter(s => s.polish_legal).length;
    }

    function renderFilterBar() {
        const container = document.createElement('div');
        container.className = 'filter-section';

        container.innerHTML = `
            <div class="filter-section__group">
                <div class="filter-section__checkboxes">
                    <label class="filter-section__checkbox">
                        <input type="checkbox" id="filterDose">
                        With dose data only
                    </label>
                    <label class="filter-section__checkbox">
                        <input type="checkbox" id="filterPL">
                        With PL status
                    </label>
                </div>
                <select id="filterClass" class="filter-section__select">
                    <option value="">All classes</option>
                    ${getClassOptions()}
                </select>
            </div>
        `;

        document.getElementById('tablesSection').appendChild(container);

        document.getElementById('filterDose').addEventListener('change', function() {
            filters.hasDose = this.checked;
            applyFilters();
        });

        document.getElementById('filterPL').addEventListener('change', function() {
            filters.hasPL = this.checked;
            applyFilters();
        });

        document.getElementById('filterClass').addEventListener('change', function() {
            filters.class = this.value;
            applyFilters();
        });
    }

    function getClassOptions() {
        const classes = new Set();
        allSubstances.forEach(s => s.classes.forEach(c => classes.add(c)));
        return Array.from(classes).sort().map(c =>
            `<option value="${c}">${capitalize(c)}</option>`
        ).join('');
    }

    function applyFilters() {
        currentPage = 1;
        filteredSubstances = allSubstances.filter(s => {
            if (filters.hasDose && (!s.dose || Object.keys(s.dose).length === 0)) return false;
            if (filters.hasPL && !s.polish_legal) return false;
            if (filters.class && s.classes && !s.classes.includes(filters.class)) return false;
            return true;
        });
        renderSubstances();
        renderPagination();
    }

    function renderSubstances() {
        const section = document.getElementById('tablesSection');
        const existingFilters = section.querySelector('.filter-section');
        const tableContainer = document.createElement('div');
        tableContainer.className = 'table-container';

        const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
        const pageItems = filteredSubstances.slice(startIdx, startIdx + ITEMS_PER_PAGE);

        if (pageItems.length === 0) {
            tableContainer.innerHTML = '<p class="text-secondary">No substances found matching filters</p>';
        } else {
            const table = document.createElement('table');
            table.className = 'dose-table';

            table.innerHTML = `
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Classes</th>
                        <th>Dose Data</th>
                        <th>PL Status</th>
                        <th>View</th>
                    </tr>
                </thead>
                <tbody id="dbTableBody">
                </tbody>
            `;

            const tbody = table.querySelector('#dbTableBody');
            pageItems.forEach(substance => {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td><a href="substance.html?id=${substance.id}" class="stat-link">${substance.name}</a></td>
                    <td>${substance.classes.map(capitalize).join(', ') || 'N/A'}</td>
                    <td>${formatDosePreview(substance.dose)}</td>
                    <td>${substance.polish_legal ? substance.polish_legal.status : 'N/A'}</td>
                    <td><a href="substance.html?id=${substance.id}" class="stat-link">🔗</a></td>
                `;
                tbody.appendChild(row);
            });

            tableContainer.appendChild(table);
        }

        section.appendChild(tableContainer);
    }

    function formatDosePreview(dose) {
        if (!dose || Object.keys(dose).length === 0) return 'N/A';
        const firstRoute = Object.entries(dose)[0];
        return firstRoute ? firstRoute[1].common || firstRoute[1].low || 'N/A' : 'N/A';
    }

    function renderPagination() {
        const totalPages = Math.ceil(filteredSubstances.length / ITEMS_PER_PAGE);

        if (totalPages <= 1) return;

        const section = document.getElementById('tablesSection');
        const pagination = document.createElement('div');
        pagination.className = 'pagination';

        for (let i = 1; i <= totalPages; i++) {
            const btn = document.createElement('button');
            btn.textContent = i;
            btn.className = 'pagination__btn' + (currentPage === i ? ' pagination__btn--active' : '');

            btn.addEventListener('click', () => {
                currentPage = i;
                renderSubstances();
                renderPagination();
                window.scrollTo({ top: 0, behavior: 'smooth' });
            });

            pagination.appendChild(btn);
        }

        section.appendChild(pagination);
    }

    function capitalize(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }

    // Search functionality
    document.getElementById('searchInput').addEventListener('input', function(e) {
        const query = e.target.value.toLowerCase().trim();

        if (query.length < 2) {
            applyFilters();
        } else {
            const searchFiltered = allSubstances.filter(s =>
                s.name.toLowerCase().includes(query) ||
                s.aliases.some(a => a.toLowerCase().includes(query))
            );

            currentPage = 1;
            filteredSubstances = searchFiltered;
            renderSubstances();
            renderPagination();
        }
    });
});