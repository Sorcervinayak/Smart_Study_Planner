class StudyPlanner {
    constructor() {
        this.tasks = this.loadTasks();
        this.currentFilter = 'all';
        this.currentSubjectFilter = 'all';
        this.currentPriorityFilter = 'all';
        this.init();
    }

    init() {
        this.bindEvents();
        this.renderTasks();
        this.updateStats();
        this.renderTimeline();
        this.checkReminders();
        setInterval(() => this.checkReminders(), 60000); // Check every minute
    }

    bindEvents() {
        // Task form submission
        document.getElementById('taskForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.addTask();
        });

        // Edit form submission
        document.getElementById('editTaskForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.updateTask();
        });

        // Filter buttons
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.setFilter(e.target.dataset.filter);
            });
        });

        // Subject filter
        document.getElementById('subjectFilter').addEventListener('change', (e) => {
            this.currentSubjectFilter = e.target.value;
            this.renderTasks();
        });

        // Priority filter
        document.getElementById('priorityFilter').addEventListener('change', (e) => {
            this.currentPriorityFilter = e.target.value;
            this.renderTasks();
        });

        // Modal close
        document.querySelector('.close').addEventListener('click', () => {
            this.closeModal();
        });

        // Click outside modal to close
        window.addEventListener('click', (e) => {
            const modal = document.getElementById('editModal');
            if (e.target === modal) {
                this.closeModal();
            }
        });

        // Populate subject filter
        this.populateSubjectFilter();
    }

    addTask() {
        const formData = new FormData(document.getElementById('taskForm'));
        const task = {
            id: Date.now(),
            title: document.getElementById('taskTitle').value,
            description: document.getElementById('taskDescription').value,
            subject: document.getElementById('subject').value,
            priority: document.getElementById('priority').value,
            dueDate: document.getElementById('dueDate').value,
            estimatedTime: parseFloat(document.getElementById('estimatedTime').value),
            completed: false,
            createdAt: new Date().toISOString()
        };

        this.tasks.push(task);
        this.saveTasks();
        this.renderTasks();
        this.updateStats();
        this.renderTimeline();
        document.getElementById('taskForm').reset();
        
        this.showNotification('Task added successfully!', 'success');
    }

    setFilter(filter) {
        this.currentFilter = filter;
        
        // Update active filter button
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === filter);
        });
        
        this.renderTasks();
    }

    renderTasks() {
        const taskList = document.getElementById('taskList');
        const filteredTasks = this.getFilteredTasks();

        if (filteredTasks.length === 0) {
            taskList.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-tasks"></i>
                    <p>No tasks found. Add a new task to get started!</p>
                </div>
            `;
            return;
        }

        taskList.innerHTML = filteredTasks.map(task => this.createTaskHTML(task)).join('');
        
        // Add event listeners to action buttons
        filteredTasks.forEach(task => {
            document.getElementById(`complete-${task.id}`)?.addEventListener('click', () => this.toggleComplete(task.id));
            document.getElementById(`edit-${task.id}`)?.addEventListener('click', () => this.openEditModal(task));
            document.getElementById(`delete-${task.id}`)?.addEventListener('click', () => this.deleteTask(task.id));
        });
    }

    getFilteredTasks() {
        return this.tasks.filter(task => {
            // Status filter
            if (this.currentFilter === 'pending' && task.completed) return false;
            if (this.currentFilter === 'completed' && !task.completed) return false;
            
            // Subject filter
            if (this.currentSubjectFilter !== 'all' && task.subject !== this.currentSubjectFilter) return false;
            
            // Priority filter
            if (this.currentPriorityFilter !== 'all' && task.priority !== this.currentPriorityFilter) return false;
            
            return true;
        }).sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
    }

    createTaskHTML(task) {
        const dueDate = new Date(task.dueDate);
        const now = new Date();
        const isOverdue = dueDate < now && !task.completed;
        
        return `
            <div class="task-item ${task.completed ? 'completed' : ''} ${task.priority}-priority" data-id="${task.id}">
                <div class="task-header">
                    <div class="task-title">${task.title}</div>
                    <div class="task-actions">
                        <button class="btn-icon btn-complete" id="complete-${task.id}">
                            <i class="fas fa-${task.completed ? 'undo' : 'check'}"></i>
                        </button>
                        <button class="btn-icon btn-edit" id="edit-${task.id}">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn-icon btn-delete" id="delete-${task.id}">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                <div class="task-meta">
                    <span class="task-subject">${this.getSubjectName(task.subject)}</span>
                    <span class="task-priority ${task.priority}">${task.priority.toUpperCase()} Priority</span>
                    <span class="task-due ${isOverdue ? 'overdue' : ''}">
                        <i class="fas fa-clock"></i> ${dueDate.toLocaleDateString()} ${dueDate.toLocaleTimeString()}
                    </span>
                    <span class="task-time"><i class="fas fa-hourglass-half"></i> ${task.estimatedTime}h</span>
                </div>
                ${task.description ? `<div class="task-description">${task.description}</div>` : ''}
            </div>
        `;
    }

    toggleComplete(taskId) {
        const task = this.tasks.find(t => t.id === taskId);
        if (task) {
            task.completed = !task.completed;
            this.saveTasks();
            this.renderTasks();
            this.updateStats();
            this.renderTimeline();
            
            this.showNotification(`Task marked as ${task.completed ? 'completed' : 'pending'}!`, 'success');
        }
    }

    openEditModal(task) {
        document.getElementById('editTaskId').value = task.id;
        document.getElementById('editTaskTitle').value = task.title;
        document.getElementById('editTaskDescription').value = task.description;
        document.getElementById('editDueDate').value = task.dueDate.slice(0, 16);
        document.getElementById('editEstimatedTime').value = task.estimatedTime;
        
        // Populate subject dropdown
        const subjectSelect = document.getElementById('editSubject');
        subjectSelect.innerHTML = this.getSubjectOptions();
        subjectSelect.value = task.subject;
        
        // Populate priority dropdown
        const prioritySelect = document.getElementById('editPriority');
        prioritySelect.innerHTML = `
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
        `;
        prioritySelect.value = task.priority;
        
        document.getElementById('editModal').style.display = 'block';
    }

    updateTask() {
        const taskId = parseInt(document.getElementById('editTaskId').value);
        const task = this.tasks.find(t => t.id === taskId);
        
        if (task) {
            task.title = document.getElementById('editTaskTitle').value;
            task.description = document.getElementById('editTaskDescription').value;
            task.subject = document.getElementById('editSubject').value;
            task.priority = document.getElementById('editPriority').value;
            task.dueDate = document.getElementById('editDueDate').value;
            task.estimatedTime = parseFloat(document.getElementById('editEstimatedTime').value);
            
            this.saveTasks();
            this.renderTasks();
            this.updateStats();
            this.renderTimeline();
            this.closeModal();
            
            this.showNotification('Task updated successfully!', 'success');
        }
    }

    deleteTask(taskId) {
        if (confirm('Are you sure you want to delete this task?')) {
            this.tasks = this.tasks.filter(t => t.id !== taskId);
            this.saveTasks();
            this.renderTasks();
            this.updateStats();
            this.renderTimeline();
            
            this.showNotification('Task deleted successfully!', 'success');
        }
    }

    closeModal() {
        document.getElementById('editModal').style.display = 'none';
    }

    updateStats() {
        const total = this.tasks.length;
        const completed = this.tasks.filter(t => t.completed).length;
        const pending = total - completed;
        const progress = total > 0 ? (completed / total) * 100 : 0;
        
        document.getElementById('totalTasks').textContent = total;
        document.getElementById('completedTasks').textContent = completed;
        document.getElementById('pendingTasks').textContent = pending;
        document.getElementById('progressFill').style.width = `${progress}%`;
    }

    renderTimeline() {
        const timeline = document.getElementById('timeline');
        const upcomingTasks = this.tasks
            .filter(task => !task.completed)
            .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
            .slice(0, 5);
        
        if (upcomingTasks.length === 0) {
            timeline.innerHTML = '<p>No upcoming tasks. Great job!</p>';
            return;
        }
        
        timeline.innerHTML = upcomingTasks.map(task => {
            const dueDate = new Date(task.dueDate);
            const now = new Date();
            const daysUntilDue = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));
            
            return `
                <div class="timeline-item">
                    <div class="timeline-date">${dueDate.toLocaleDateString()}</div>
                    <div class="timeline-bar">
                        <div class="timeline-progress" style="width: ${Math.max(0, Math.min(100, (1 - daysUntilDue/7) * 100))}%"></div>
                    </div>
                    <div class="timeline-task">${task.title}</div>
                </div>
            `;
        }).join('');
    }

    checkReminders() {
        const now = new Date();
        const upcomingReminders = document.getElementById('upcomingReminders');
        const reminders = this.tasks
            .filter(task => !task.completed)
            .filter(task => {
                const dueDate = new Date(task.dueDate);
                const timeDiff = dueDate - now;
                return timeDiff > 0 && timeDiff < 24 * 60 * 60 * 1000; // Within 24 hours
            })
            .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
        
        if (reminders.length === 0) {
            upcomingReminders.innerHTML = '<p>No upcoming deadlines</p>';
            return;
        }
        
        upcomingReminders.innerHTML = reminders.map(task => {
            const dueDate = new Date(task.dueDate);
            const hoursUntilDue = Math.ceil((dueDate - now) / (1000 * 60 * 60));
            
            return `
                <div class="reminder-item">
                    <strong>${task.title}</strong>
                    <span>Due in ${hoursUntilDue} hours</span>
                </div>
            `;
        }).join('');
        
        // Show browser notification for very urgent tasks (within 1 hour)
        reminders.filter(task => {
            const dueDate = new Date(task.dueDate);
            return (dueDate - now) < 60 * 60 * 1000;
        }).forEach(task => {
            this.showBrowserNotification(task);
        });
    }

    showBrowserNotification(task) {
        if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('Study Planner Reminder', {
                body: `"${task.title}" is due soon!`,
                icon: '/favicon.ico'
            });
        }
    }

    populateSubjectFilter() {
        const subjects = {
            'math': 'Mathematics',
            'science': 'Science',
            'english': 'English',
            'hindi' : 'Hindi',
            'history': 'History',
            'civics': 'Civics',
            'economics' : 'Economics',
            'programming': 'Programming',
            'other': 'Other'
        };
        
        const filter = document.getElementById('subjectFilter');
        Object.entries(subjects).forEach(([value, name]) => {
            const option = document.createElement('option');
            option.value = value;
            option.textContent = name;
            filter.appendChild(option);
        });
    }

    getSubjectOptions() {
        const subjects = {
            'math': 'Mathematics',
            'science': 'Science',
            'english': 'English',
            'history': 'History',
            'programming': 'Programming',
            'other': 'Other'
        };
        
        return Object.entries(subjects).map(([value, name]) => 
            `<option value="${value}">${name}</option>`
        ).join('');
    }

    getSubjectName(subjectKey) {
        const subjects = {
            'math': 'Mathematics',
            'science': 'Science',
            'english': 'English',
            'history': 'History',
            'programming': 'Programming',
            'other': 'Other'
        };
        return subjects[subjectKey] || subjectKey;
    }

    showNotification(message, type) {
        // Create notification element
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <span>${message}</span>
            <button onclick="this.parentElement.remove()">&times;</button>
        `;
        
        // Add styles
        notification.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'success' ? '#4CAF50' : '#ff9800'};
            color: white;
            padding: 15px 20px;
            border-radius: 5px;
            box-shadow: 0 2px 10px rgba(0,0,0,0.2);
            z-index: 1000;
            display: flex;
            align-items: center;
            gap: 10px;
        `;
        
        document.body.appendChild(notification);
        
        // Remove after 3 seconds
        setTimeout(() => {
            if (notification.parentElement) {
                notification.remove();
            }
        }, 3000);
    }

    saveTasks() {
        localStorage.setItem('studyPlannerTasks', JSON.stringify(this.tasks));
    }

    loadTasks() {
        const saved = localStorage.getItem('studyPlannerTasks');
        return saved ? JSON.parse(saved) : [];
    }
}

// Request notification permission
if ('Notification' in window) {
    Notification.requestPermission();
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new StudyPlanner();
});

// Add some sample data if no tasks exist
function addSampleData() {
    const planner = new StudyPlanner();
    if (planner.tasks.length === 0) {
        const sampleTasks = [
            {
                id: 1,
                title: "Complete Math Assignment",
                description: "Chapter 5 exercises on derivatives",
                subject: "math",
                priority: "high",
                dueDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
                estimatedTime: 3,
                completed: false,
                createdAt: new Date().toISOString()
            },
            {
                id: 2,
                title: "Read Science Chapter",
                description: "Biology chapter on cell structure",
                subject: "science",
                priority: "medium",
                dueDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
                estimatedTime: 2,
                completed: false,
                createdAt: new Date().toISOString()
            }
        ];
        
        planner.tasks = sampleTasks;
        planner.saveTasks();
        planner.renderTasks();
        planner.updateStats();
    }
}

// Uncomment the line below to add sample data on first load
// document.addEventListener('DOMContentLoaded', addSampleData);