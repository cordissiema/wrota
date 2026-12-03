document.addEventListener('DOMContentLoaded', function() {
    const params = new URLSearchParams(window.location.search);
    const substanceId = params.get('id');

    if (!substanceId) {
        window.location.href = 'index.html';
        return;
    }

    fetch('data/substances.json')
        .then(response => response.json())
        .then(data => {
            const substance = data.substances.find(s => s.id === substanceId);
            if (substance) {
                renderSubstance(substance);
            } else {
                document.getElementById('substanceName').textContent = 'Substance Not Found';
                document.querySelector('.detail-content').innerHTML =
                    '<p class="text-secondary">The substance you are looking for does not exist in the database.</p>';
            }
        })
        .catch(error => {
            console.error('Error loading substance:', error);
            document.getElementById('substanceName').textContent = 'Error Loading Substance';
        });

    function renderSubstance(substance) {
        document.getElementById('substanceName').textContent = substance.name;
        document.getElementById('substanceId').textContent = substance.id;

        renderDoseTable(substance.dose);
        renderDuration(substance.duration);
        renderEffects(substance);
        renderClasses(substance.classes);
        renderLegalStatus(substance.polish_legal);
    }

    function renderDoseTable(dose) {
        const tbody = document.getElementById('doseTableBody');
        tbody.innerHTML = '';

        if (!dose || Object.keys(dose).length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="text-secondary">Dose data unavailable</td></tr>';
            return;
        }

        Object.entries(dose).forEach(([route, ranges]) => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${capitalize(route)}</td>
                <td>${ranges.low || 'N/A'}</td>
                <td>${ranges.common || 'N/A'}</td>
                <td>${ranges.high || 'N/A'}</td>
            `;
            tbody.appendChild(row);
        });
    }

    function renderDuration(duration) {
        const container = document.getElementById('durationInfo');

        if (!duration) {
            container.innerHTML = '<p class="text-secondary">Duration data unavailable</p>';
            return;
        }

        container.innerHTML = `
            <ul>
                <li><strong>Onset:</strong> ${duration.onset}</li>
                <li><strong>Peak:</strong> ${duration.peak}</li>
                <li><strong>Come-down:</strong> ${duration.come_down}</li>
                <li><strong>Total:</strong> ${duration.total}</li>
            </ul>
        `;
    }

    function renderEffects(substance) {
        const container = document.getElementById('effectsInfo');

        if (!substance.effects) {
            container.innerHTML = '<p class="text-secondary">Effects data is documented in sources but not yet extracted</p>';
            return;
        }

        const list = document.createElement('ul');
        Object.entries(substance.effects).forEach(([category, effects]) => {
            const li = document.createElement('li');
            li.innerHTML = `<strong>${capitalize(category)}:</strong> ${effects.join(', ')}`;
            list.appendChild(li);
        });
        container.appendChild(list);
    }

    function renderClasses(classes) {
        const container = document.getElementById('classesInfo');

        if (!classes || classes.length === 0) {
            container.innerHTML = '<p class="text-secondary">No classifications available</p>';
            return;
        }

        container.innerHTML = `<p>${classes.map(capitalize).join(', ')}</p>`;
    }

    function renderLegalStatus(legal) {
        const container = document.getElementById('legalInfo');

        if (!legal) {
            container.innerHTML = '<p class="text-secondary">Legal status not documented</p>';
            return;
        }

        container.innerHTML = `
            <p><strong>Status:</strong> ${legal.status}</p>
            ${legal.note ? `<p><strong>Note:</strong> ${legal.note}</p>` : ''}
        `;
    }

    function capitalize(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }
});