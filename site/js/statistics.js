document.addEventListener('DOMContentLoaded', function() {
    fetch('data/substances.json')
        .then(response => response.json())
        .then(data => {
            renderStatistics(data.substances);
        })
        .catch(error => {
            console.error('Error loading statistics:', error);
            document.getElementById('statsContent').innerHTML =
                '<p class="text-secondary">Error loading statistics</p>';
        });

    function renderStatistics(substances) {
        const total = substances.length;
        const withDose = substances.filter(s => s.dose && Object.keys(s.dose).length > 0).length;
        const withPL = substances.filter(s => s.polish_legal).length;
        const withDuration = substances.filter(s => s.duration).length;
        const withEffects = substances.filter(s => s.effects && Object.keys(s.effects).length > 0).length;

        document.getElementById('totalSubstances').textContent = total;
        document.getElementById('withDoseData').textContent = withDose;
        document.getElementById('withPLStatus').textContent = withPL;
        document.getElementById('withDuration').textContent = withDuration;
        document.getElementById('withEffects').textContent = withEffects;

        renderClassDistribution(substances);
        renderQualityMetrics(total, withDose, withPL, withDuration, withEffects);
    }

    function renderClassDistribution(substances) {
        const classCount = {};
        substances.forEach(s => {
            s.classes.forEach(c => {
                classCount[c] = (classCount[c] || 0) + 1;
            });
        });

        const container = document.getElementById('classChart');
        container.innerHTML = Object.entries(classCount)
            .sort((a, b) => b[1] - a[1])
            .map(([cls, count]) => {
                const percentage = ((count / substances.length) * 100).toFixed(1);
                return `
                    <div class="stat-item">
                        <span class="stat-item__label">${capitalize(cls)}</span>
                        <span class="stat-item__count">(${count})</span>
                        <span class="stat-item__percentage">${percentage}%</span>
                    </div>
                `;
            }).join('');
    }

    function renderQualityMetrics(total, withDose, withPL, withDuration, withEffects) {
        const metrics = [
            { label: 'Dose Data Coverage', value: withDose, total },
            { label: 'Polish Legal Status', value: withPL, total },
            { label: 'Duration Data', value: withDuration, total },
            { label: 'Effects Data', value: withEffects, total }
        ];

        const container = document.getElementById('qualityMetrics');
        container.innerHTML = metrics.map(m => {
            const pct = ((m.value / m.total) * 100).toFixed(1);
            return `
                <div class="quality-metric">
                    <span class="quality-metric__label">${m.label}</span>
                    <div class="quality-metric__bar">
                        <div class="quality-metric__track">
                            <div class="quality-metric__fill" style="width: ${pct}%;"></div>
                        </div>
                        <span class="quality-metric__value">${pct}%</span>
                        <span class="quality-metric__count">(n=${m.value})</span>
                    </div>
                </div>
            `;
        }).join('');
    }

    function capitalize(str) {
        return str.charAt(0).toUpperCase() + str.slice(1);
    }
});