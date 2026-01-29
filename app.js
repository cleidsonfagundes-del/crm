// CRM Kanban Application
class CRMKanban {
    constructor() {
        this.clients = this.loadClients();
        this.currentView = 'kanban';
        this.editingClientId = null;
        this.draggedCard = null;
        
        this.stages = [
            { id: 'lead', name: 'Lead', icon: '🎯' },
            { id: 'contatado', name: 'Contatado', icon: '📞' },
            { id: 'proposta', name: 'Proposta enviada', icon: '📝' },
            { id: 'negociacao', name: 'Negociação', icon: '💬' },
            { id: 'fechamento', name: 'Fechamento', icon: '🤝' },
            { id: 'venda', name: 'Venda', icon: '💰' },
            { id: 'faturamento', name: 'Faturamento', icon: '🧾' },
            { id: 'instalacao', name: 'Acompanhar instalação', icon: '🔧' },
            { id: 'finalizada', name: 'Venda finalizada', icon: '✅' },
            { id: 'perda', name: 'Perda', icon: '❌' }
        ];

        this.lossReasons = {
            'preco': 'Preço',
            'prazo': 'Prazo',
            'concorrencia': 'Concorrência',
            'desistencia': 'Desistência do cliente',
            'sem_orcamento': 'Sem orçamento',
            'outro': 'Outro'
        };

        this.init();
    }

    init() {
        this.setupEventListeners();
        this.renderKanban();
        this.setupMoneyMask();
        this.setupPhoneMask();
        this.setupCPFMask();
        this.setupCNPJMask();
    }

    setupEventListeners() {
        // Navigation
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const view = e.currentTarget.dataset.view;
                this.switchView(view);
            });
        });

        // New client button
        document.getElementById('newClientBtn').addEventListener('click', () => {
            this.openModal();
        });

        // Modal controls
        document.getElementById('closeModal').addEventListener('click', () => {
            this.closeModal();
        });

        document.getElementById('cancelBtn').addEventListener('click', () => {
            this.closeModal();
        });

        // Click outside modal to close
        document.getElementById('clientModal').addEventListener('click', (e) => {
            if (e.target.id === 'clientModal') {
                this.closeModal();
            }
        });

        // Form submission
        document.getElementById('clientForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveClient();
        });

        // Stage change triggers loss reason
        document.getElementById('stage').addEventListener('change', (e) => {
            this.toggleLossReason(e.target.value);
        });

        // Loss reason change
        document.getElementById('lossReason').addEventListener('change', (e) => {
            this.toggleOtherReason(e.target.value);
        });

        // Filters
        document.getElementById('stageFilter').addEventListener('change', () => {
            this.renderKanban();
        });

        document.getElementById('searchInput').addEventListener('input', () => {
            this.renderKanban();
        });

        // Dashboard refresh
        document.getElementById('refreshDashboard').addEventListener('click', () => {
            this.renderDashboard();
        });
    }

    switchView(view) {
        this.currentView = view;

        // Update navigation buttons
        document.querySelectorAll('.nav-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.view === view) {
                btn.classList.add('active');
            }
        });

        // Update view containers
        document.querySelectorAll('.view-container').forEach(container => {
            container.classList.remove('active');
        });

        if (view === 'kanban') {
            document.getElementById('kanbanView').classList.add('active');
            this.renderKanban();
        } else if (view === 'dashboard') {
            document.getElementById('dashboardView').classList.add('active');
            this.renderDashboard();
        }
    }

    renderKanban() {
        const board = document.getElementById('kanbanBoard');
        board.innerHTML = '';

        const filter = document.getElementById('stageFilter').value;
        const search = document.getElementById('searchInput').value.toLowerCase();

        this.stages.forEach(stage => {
            const column = document.createElement('div');
            column.className = 'kanban-column';
            column.dataset.stage = stage.id;

            const clients = this.getClientsByStage(stage.id, filter, search);

            column.innerHTML = `
                <div class="column-header">
                    <div class="column-title">${stage.icon} ${stage.name}</div>
                    <div class="column-count">${clients.length}</div>
                </div>
                <div class="column-cards" data-stage="${stage.id}"></div>
            `;

            const cardsContainer = column.querySelector('.column-cards');
            clients.forEach(client => {
                const card = this.createCard(client);
                cardsContainer.appendChild(card);
            });

            // Setup drop zone
            this.setupDropZone(cardsContainer);

            board.appendChild(column);
        });
    }

    createCard(client) {
        const card = document.createElement('div');
        card.className = 'kanban-card';
        card.draggable = true;
        card.dataset.clientId = client.id;

        const contactInfo = [];
        if (client.phone) contactInfo.push(`📞 ${client.phone}`);
        if (client.email) contactInfo.push(`📧 ${client.email}`);
        
        const projectInfo = client.projectName ? `<div class="card-info-item">🏗️ ${client.projectName}</div>` : '';
        
        let lossReasonHtml = '';
        if (client.stage === 'perda' && client.lossReason) {
            const reasonText = client.lossReason === 'outro' ? client.otherReason : this.lossReasons[client.lossReason];
            lossReasonHtml = `<div class="card-loss-reason">❌ Motivo: ${reasonText}</div>`;
        }

        card.innerHTML = `
            <div class="card-header">
                <div class="card-title">${client.name}</div>
                <div class="card-actions">
                    <button class="card-btn edit-btn" title="Editar">✏️</button>
                    <button class="card-btn delete-btn" title="Excluir">🗑️</button>
                </div>
            </div>
            <div class="card-info">
                ${projectInfo}
                ${contactInfo.map(info => `<div class="card-info-item">${info}</div>`).join('')}
            </div>
            <div class="card-value">${this.formatMoney(client.saleValue)}</div>
            ${lossReasonHtml}
        `;

        // Setup drag events
        card.addEventListener('dragstart', (e) => {
            this.draggedCard = card;
            card.classList.add('dragging');
            e.dataTransfer.effectAllowed = 'move';
        });

        card.addEventListener('dragend', () => {
            card.classList.remove('dragging');
            this.draggedCard = null;
        });

        // Edit button
        card.querySelector('.edit-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.editClient(client.id);
        });

        // Delete button
        card.querySelector('.delete-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            this.deleteClient(client.id);
        });

        return card;
    }

    setupDropZone(container) {
        container.addEventListener('dragover', (e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = 'move';

            const afterElement = this.getDragAfterElement(container, e.clientY);
            if (afterElement == null) {
                container.appendChild(this.draggedCard);
            } else {
                container.insertBefore(this.draggedCard, afterElement);
            }
        });

        container.addEventListener('drop', (e) => {
            e.preventDefault();
            const newStage = container.dataset.stage;
            const clientId = this.draggedCard.dataset.clientId;
            
            this.updateClientStage(clientId, newStage);
        });
    }

    getDragAfterElement(container, y) {
        const draggableElements = [...container.querySelectorAll('.kanban-card:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;

            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    updateClientStage(clientId, newStage) {
        const client = this.clients.find(c => c.id === clientId);
        if (!client) return;

        // If moving to "perda", ask for reason
        if (newStage === 'perda' && (!client.lossReason || client.stage !== 'perda')) {
            this.editClient(clientId, true); // Force edit with loss reason
            return;
        }

        client.stage = newStage;
        this.saveClients();
        this.renderKanban();
    }

    getClientsByStage(stage, filter, search) {
        let filtered = this.clients.filter(c => c.stage === stage);

        if (filter) {
            filtered = filtered.filter(c => c.stage === filter);
        }

        if (search) {
            filtered = filtered.filter(c => 
                c.name.toLowerCase().includes(search) ||
                c.phone.toLowerCase().includes(search) ||
                c.email.toLowerCase().includes(search)
            );
        }

        return filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    openModal(client = null) {
        this.editingClientId = client ? client.id : null;
        const modal = document.getElementById('clientModal');
        const form = document.getElementById('clientForm');
        const title = document.getElementById('modalTitle');

        title.textContent = client ? 'Editar Oportunidade' : 'Nova Oportunidade';
        
        if (client) {
            document.getElementById('clientName').value = client.name;
            document.getElementById('projectName').value = client.projectName || '';
            document.getElementById('phone').value = client.phone || '';
            document.getElementById('email').value = client.email || '';
            document.getElementById('cpf').value = client.cpf || '';
            document.getElementById('cnpj').value = client.cnpj || '';
            document.getElementById('address').value = client.address || '';
            document.getElementById('saleValue').value = this.formatMoney(client.saleValue);
            document.getElementById('stage').value = client.stage;
            
            if (client.lossReason) {
                document.getElementById('lossReason').value = client.lossReason;
                if (client.lossReason === 'outro' && client.otherReason) {
                    document.getElementById('otherReason').value = client.otherReason;
                }
            }

            this.toggleLossReason(client.stage);
            if (client.lossReason) {
                this.toggleOtherReason(client.lossReason);
            }
        } else {
            form.reset();
            document.getElementById('lossReasonGroup').style.display = 'none';
            document.getElementById('otherReasonGroup').style.display = 'none';
        }

        modal.classList.add('active');
    }

    closeModal() {
        const modal = document.getElementById('clientModal');
        modal.classList.remove('active');
        this.editingClientId = null;
        document.getElementById('clientForm').reset();
        document.getElementById('lossReasonGroup').style.display = 'none';
        document.getElementById('otherReasonGroup').style.display = 'none';
    }

    saveClient() {
        const stage = document.getElementById('stage').value;
        const lossReason = document.getElementById('lossReason').value;

        // Validate loss reason if stage is "perda"
        if (stage === 'perda' && !lossReason) {
            alert('Por favor, selecione o motivo da perda.');
            return;
        }

        if (lossReason === 'outro' && !document.getElementById('otherReason').value.trim()) {
            alert('Por favor, especifique o motivo da perda.');
            return;
        }

        const client = {
            id: this.editingClientId || this.generateId(),
            name: document.getElementById('clientName').value,
            projectName: document.getElementById('projectName').value,
            phone: document.getElementById('phone').value,
            email: document.getElementById('email').value,
            cpf: document.getElementById('cpf').value,
            cnpj: document.getElementById('cnpj').value,
            address: document.getElementById('address').value,
            saleValue: this.parseMoney(document.getElementById('saleValue').value),
            stage: stage,
            lossReason: stage === 'perda' ? lossReason : null,
            otherReason: (stage === 'perda' && lossReason === 'outro') ? document.getElementById('otherReason').value : null,
            createdAt: this.editingClientId ? 
                this.clients.find(c => c.id === this.editingClientId).createdAt : 
                new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        if (this.editingClientId) {
            const index = this.clients.findIndex(c => c.id === this.editingClientId);
            this.clients[index] = client;
        } else {
            this.clients.push(client);
        }

        this.saveClients();
        this.closeModal();
        this.renderKanban();
    }

    editClient(clientId, forceLossReason = false) {
        const client = this.clients.find(c => c.id === clientId);
        if (client) {
            this.openModal(client);
            if (forceLossReason && client.stage === 'perda') {
                document.getElementById('stage').value = 'perda';
                this.toggleLossReason('perda');
            }
        }
    }

    deleteClient(clientId) {
        if (confirm('Tem certeza que deseja excluir esta oportunidade?')) {
            this.clients = this.clients.filter(c => c.id !== clientId);
            this.saveClients();
            this.renderKanban();
        }
    }

    toggleLossReason(stage) {
        const lossReasonGroup = document.getElementById('lossReasonGroup');
        const lossReasonSelect = document.getElementById('lossReason');
        
        if (stage === 'perda') {
            lossReasonGroup.style.display = 'block';
            lossReasonSelect.required = true;
        } else {
            lossReasonGroup.style.display = 'none';
            lossReasonSelect.required = false;
            document.getElementById('otherReasonGroup').style.display = 'none';
        }
    }

    toggleOtherReason(reason) {
        const otherReasonGroup = document.getElementById('otherReasonGroup');
        const otherReasonInput = document.getElementById('otherReason');
        
        if (reason === 'outro') {
            otherReasonGroup.style.display = 'block';
            otherReasonInput.required = true;
        } else {
            otherReasonGroup.style.display = 'none';
            otherReasonInput.required = false;
        }
    }

    renderDashboard() {
        this.updateMetrics();
        this.updateStageDetails();
        this.updateLossAnalysis();
    }

    updateMetrics() {
        const totalOpen = this.clients
            .filter(c => c.stage !== 'finalizada' && c.stage !== 'perda')
            .reduce((sum, c) => sum + c.saleValue, 0);

        const totalFinalized = this.clients
            .filter(c => c.stage === 'finalizada')
            .reduce((sum, c) => sum + c.saleValue, 0);

        const totalLost = this.clients
            .filter(c => c.stage === 'perda')
            .reduce((sum, c) => sum + c.saleValue, 0);

        document.getElementById('totalOpen').textContent = this.formatMoney(totalOpen);
        document.getElementById('totalFinalized').textContent = this.formatMoney(totalFinalized);
        document.getElementById('totalLost').textContent = this.formatMoney(totalLost);
    }

    updateStageDetails() {
        const tbody = document.querySelector('#stageDetailsTable tbody');
        tbody.innerHTML = '';

        this.stages.forEach(stage => {
            const clients = this.clients.filter(c => c.stage === stage.id);
            const total = clients.reduce((sum, c) => sum + c.saleValue, 0);

            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${stage.icon} ${stage.name}</td>
                <td>${clients.length}</td>
                <td>${this.formatMoney(total)}</td>
            `;
            tbody.appendChild(row);
        });
    }

    updateLossAnalysis() {
        const lossReasonsContainer = document.getElementById('lossReasons');
        lossReasonsContainer.innerHTML = '';

        const lostClients = this.clients.filter(c => c.stage === 'perda');
        const reasonCounts = {};
        const reasonValues = {};

        lostClients.forEach(client => {
            const reason = client.lossReason || 'não especificado';
            reasonCounts[reason] = (reasonCounts[reason] || 0) + 1;
            reasonValues[reason] = (reasonValues[reason] || 0) + client.saleValue;
        });

        if (Object.keys(reasonCounts).length === 0) {
            lossReasonsContainer.innerHTML = '<p style="color: var(--text-secondary);">Nenhuma perda registrada.</p>';
            return;
        }

        Object.entries(reasonCounts).forEach(([reason, count]) => {
            const reasonName = reason === 'outro' ? 'Outro' : (this.lossReasons[reason] || reason);
            const value = reasonValues[reason];

            const item = document.createElement('div');
            item.className = 'loss-reason-item';
            item.innerHTML = `
                <h4>${reasonName}</h4>
                <p>${count} ${count === 1 ? 'oportunidade' : 'oportunidades'}</p>
                <p style="font-size: 1rem; color: var(--danger-color);">${this.formatMoney(value)}</p>
            `;
            lossReasonsContainer.appendChild(item);
        });
    }

    // Utility functions
    setupMoneyMask() {
        const input = document.getElementById('saleValue');
        input.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            value = (parseInt(value) / 100).toFixed(2);
            e.target.value = this.formatMoney(parseFloat(value));
        });
    }

    setupPhoneMask() {
        const input = document.getElementById('phone');
        input.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 11) value = value.slice(0, 11);
            
            if (value.length > 10) {
                value = value.replace(/^(\d{2})(\d{5})(\d{4}).*/, '($1) $2-$3');
            } else if (value.length > 6) {
                value = value.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, '($1) $2-$3');
            } else if (value.length > 2) {
                value = value.replace(/^(\d{2})(\d{0,5})/, '($1) $2');
            } else {
                value = value.replace(/^(\d*)/, '($1');
            }
            
            e.target.value = value;
        });
    }

    setupCPFMask() {
        const input = document.getElementById('cpf');
        input.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 11) value = value.slice(0, 11);
            value = value.replace(/(\d{3})(\d)/, '$1.$2');
            value = value.replace(/(\d{3})(\d)/, '$1.$2');
            value = value.replace(/(\d{3})(\d{1,2})$/, '$1-$2');
            e.target.value = value;
        });
    }

    setupCNPJMask() {
        const input = document.getElementById('cnpj');
        input.addEventListener('input', (e) => {
            let value = e.target.value.replace(/\D/g, '');
            if (value.length > 14) value = value.slice(0, 14);
            value = value.replace(/^(\d{2})(\d)/, '$1.$2');
            value = value.replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3');
            value = value.replace(/\.(\d{3})(\d)/, '.$1/$2');
            value = value.replace(/(\d{4})(\d)/, '$1-$2');
            e.target.value = value;
        });
    }

    formatMoney(value) {
        return new Intl.NumberFormat('pt-BR', {
            style: 'currency',
            currency: 'BRL'
        }).format(value || 0);
    }

    parseMoney(value) {
        const cleaned = value.replace(/[^\d,]/g, '').replace(',', '.');
        return parseFloat(cleaned) || 0;
    }

    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    }

    loadClients() {
        const stored = localStorage.getItem('crmClients');
        return stored ? JSON.parse(stored) : [];
    }

    saveClients() {
        localStorage.setItem('crmClients', JSON.stringify(this.clients));
    }
}

// Initialize the application
document.addEventListener('DOMContentLoaded', () => {
    new CRMKanban();
});
