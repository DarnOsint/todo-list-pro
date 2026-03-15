(function () {
    'use strict';

    const STORAGE_KEY = 'todo-list-pro-tasks';

    // DOM elements
    const taskList = document.getElementById('taskList');
    const emptyState = document.getElementById('emptyState');
    const taskStats = document.getElementById('taskStats');
    const searchInput = document.getElementById('searchInput');
    const filterCategory = document.getElementById('filterCategory');
    const filterPriority = document.getElementById('filterPriority');
    const filterStatus = document.getElementById('filterStatus');
    const addTaskBtn = document.getElementById('addTaskBtn');
    const modalOverlay = document.getElementById('modalOverlay');
    const modalTitle = document.getElementById('modalTitle');
    const modalClose = document.getElementById('modalClose');
    const cancelBtn = document.getElementById('cancelBtn');
    const taskForm = document.getElementById('taskForm');
    const taskTitleInput = document.getElementById('taskTitle');
    const taskDescriptionInput = document.getElementById('taskDescription');
    const taskPriorityInput = document.getElementById('taskPriority');
    const taskCategoryInput = document.getElementById('taskCategory');
    const taskDueDateInput = document.getElementById('taskDueDate');

    let tasks = [];
    let editingId = null;
    let draggedItem = null;

    // Load tasks from localStorage
    function loadTasks() {
        try {
            const data = localStorage.getItem(STORAGE_KEY);
            tasks = data ? JSON.parse(data) : [];
        } catch (e) {
            tasks = [];
        }
    }

    // Save tasks to localStorage
    function saveTasks() {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    }

    // Generate unique ID
    function generateId() {
        return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    }

    // Format date for display
    function formatDate(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr + 'T00:00:00');
        const options = { month: 'short', day: 'numeric', year: 'numeric' };
        return date.toLocaleDateString('en-US', options);
    }

    // Check if a date is overdue
    function isOverdue(dateStr) {
        if (!dateStr) return false;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const due = new Date(dateStr + 'T00:00:00');
        return due < today;
    }

    // Get filtered and searched tasks
    function getFilteredTasks() {
        const search = searchInput.value.toLowerCase().trim();
        const category = filterCategory.value;
        const priority = filterPriority.value;
        const status = filterStatus.value;

        return tasks.filter(function (task) {
            if (search && !task.title.toLowerCase().includes(search) &&
                !(task.description && task.description.toLowerCase().includes(search))) {
                return false;
            }
            if (category !== 'all' && task.category !== category) return false;
            if (priority !== 'all' && task.priority !== priority) return false;
            if (status === 'active' && task.completed) return false;
            if (status === 'completed' && !task.completed) return false;
            return true;
        });
    }

    // Render the task list
    function render() {
        var filtered = getFilteredTasks();

        taskList.innerHTML = '';

        if (filtered.length === 0) {
            emptyState.classList.add('visible');
        } else {
            emptyState.classList.remove('visible');
        }

        // Stats
        var total = tasks.length;
        var completed = tasks.filter(function (t) { return t.completed; }).length;
        var active = total - completed;
        taskStats.textContent = total > 0
            ? total + ' total \u00B7 ' + active + ' active \u00B7 ' + completed + ' completed'
            : '';

        filtered.forEach(function (task) {
            var li = document.createElement('li');
            li.className = 'task-item' + (task.completed ? ' completed' : '');
            li.setAttribute('data-id', task.id);
            li.setAttribute('draggable', 'true');

            var dueDateHtml = '';
            if (task.dueDate) {
                var overdue = !task.completed && isOverdue(task.dueDate);
                dueDateHtml = '<span class="task-due' + (overdue ? ' overdue' : '') + '">' +
                    (overdue ? 'Overdue: ' : 'Due: ') + formatDate(task.dueDate) + '</span>';
            }

            var descHtml = task.description
                ? '<p class="task-desc">' + escapeHtml(task.description) + '</p>'
                : '';

            li.innerHTML =
                '<div class="task-checkbox" data-action="toggle">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 13l4 4L19 7"/></svg>' +
                '</div>' +
                '<div class="task-content">' +
                    '<div class="task-title">' + escapeHtml(task.title) + '</div>' +
                    descHtml +
                    '<div class="task-meta">' +
                        '<span class="badge badge-' + task.priority + '">' + task.priority + '</span>' +
                        '<span class="badge badge-category">' + escapeHtml(task.category) + '</span>' +
                        dueDateHtml +
                    '</div>' +
                '</div>' +
                '<div class="task-actions">' +
                    '<button data-action="edit" title="Edit task">' +
                        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>' +
                    '</button>' +
                    '<button class="delete-btn" data-action="delete" title="Delete task">' +
                        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M8 6V4a2 2 0 012-2h4a2 2 0 012 2v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6h14"/><path d="M10 11v6M14 11v6"/></svg>' +
                    '</button>' +
                '</div>';

            // Drag events
            li.addEventListener('dragstart', handleDragStart);
            li.addEventListener('dragend', handleDragEnd);
            li.addEventListener('dragover', handleDragOver);
            li.addEventListener('dragenter', handleDragEnter);
            li.addEventListener('dragleave', handleDragLeave);
            li.addEventListener('drop', handleDrop);

            taskList.appendChild(li);
        });
    }

    // Escape HTML to prevent XSS
    function escapeHtml(str) {
        var div = document.createElement('div');
        div.textContent = str;
        return div.innerHTML;
    }

    // Task actions via event delegation
    taskList.addEventListener('click', function (e) {
        var target = e.target.closest('[data-action]');
        if (!target) return;

        var taskItem = target.closest('.task-item');
        var id = taskItem.getAttribute('data-id');
        var action = target.getAttribute('data-action');

        if (action === 'toggle') {
            toggleTask(id);
        } else if (action === 'edit') {
            openEditModal(id);
        } else if (action === 'delete') {
            deleteTask(id);
        }
    });

    // Toggle task completion
    function toggleTask(id) {
        var task = tasks.find(function (t) { return t.id === id; });
        if (task) {
            task.completed = !task.completed;
            saveTasks();
            render();
        }
    }

    // Delete task
    function deleteTask(id) {
        tasks = tasks.filter(function (t) { return t.id !== id; });
        saveTasks();
        render();
    }

    // Open modal for adding
    function openAddModal() {
        editingId = null;
        modalTitle.textContent = 'Add New Task';
        taskForm.reset();
        taskPriorityInput.value = 'medium';
        modalOverlay.classList.add('active');
        setTimeout(function () { taskTitleInput.focus(); }, 200);
    }

    // Open modal for editing
    function openEditModal(id) {
        var task = tasks.find(function (t) { return t.id === id; });
        if (!task) return;

        editingId = id;
        modalTitle.textContent = 'Edit Task';
        taskTitleInput.value = task.title;
        taskDescriptionInput.value = task.description || '';
        taskPriorityInput.value = task.priority;
        taskCategoryInput.value = task.category;
        taskDueDateInput.value = task.dueDate || '';
        modalOverlay.classList.add('active');
        setTimeout(function () { taskTitleInput.focus(); }, 200);
    }

    // Close modal
    function closeModal() {
        modalOverlay.classList.remove('active');
        editingId = null;
    }

    // Form submit
    taskForm.addEventListener('submit', function (e) {
        e.preventDefault();

        var title = taskTitleInput.value.trim();
        if (!title) return;

        if (editingId) {
            var task = tasks.find(function (t) { return t.id === editingId; });
            if (task) {
                task.title = title;
                task.description = taskDescriptionInput.value.trim();
                task.priority = taskPriorityInput.value;
                task.category = taskCategoryInput.value;
                task.dueDate = taskDueDateInput.value || '';
            }
        } else {
            tasks.unshift({
                id: generateId(),
                title: title,
                description: taskDescriptionInput.value.trim(),
                priority: taskPriorityInput.value,
                category: taskCategoryInput.value,
                dueDate: taskDueDateInput.value || '',
                completed: false,
                createdAt: new Date().toISOString()
            });
        }

        saveTasks();
        render();
        closeModal();
    });

    // Event listeners for modal
    addTaskBtn.addEventListener('click', openAddModal);
    modalClose.addEventListener('click', closeModal);
    cancelBtn.addEventListener('click', closeModal);
    modalOverlay.addEventListener('click', function (e) {
        if (e.target === modalOverlay) closeModal();
    });

    // Close on Escape key
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeModal();
    });

    // Filters and search
    searchInput.addEventListener('input', render);
    filterCategory.addEventListener('change', render);
    filterPriority.addEventListener('change', render);
    filterStatus.addEventListener('change', render);

    // Drag and Drop
    function handleDragStart(e) {
        draggedItem = this;
        this.classList.add('dragging');
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', this.getAttribute('data-id'));
    }

    function handleDragEnd() {
        this.classList.remove('dragging');
        document.querySelectorAll('.task-item').forEach(function (item) {
            item.classList.remove('drag-over');
        });
        draggedItem = null;
    }

    function handleDragOver(e) {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
    }

    function handleDragEnter(e) {
        e.preventDefault();
        if (this !== draggedItem) {
            this.classList.add('drag-over');
        }
    }

    function handleDragLeave() {
        this.classList.remove('drag-over');
    }

    function handleDrop(e) {
        e.preventDefault();
        this.classList.remove('drag-over');

        if (this === draggedItem) return;

        var draggedId = e.dataTransfer.getData('text/plain');
        var targetId = this.getAttribute('data-id');

        var draggedIndex = tasks.findIndex(function (t) { return t.id === draggedId; });
        var targetIndex = tasks.findIndex(function (t) { return t.id === targetId; });

        if (draggedIndex === -1 || targetIndex === -1) return;

        var draggedTask = tasks.splice(draggedIndex, 1)[0];
        tasks.splice(targetIndex, 0, draggedTask);

        saveTasks();
        render();
    }

    // Initialize
    loadTasks();
    render();
})();
