// --- State Management ---
const appState = {
    currentDate: new Date(),
    view: 'month', // 'month' | 'week'
    classes: [],
    draggedClassId: null,
    isDragging: false
};

// --- DOM Elements ---
const elements = {
    calendarContainer: document.getElementById('calendar-container'),
    currentMonthYear: document.getElementById('current-month-year'),
    prevBtn: document.getElementById('prev-btn'),
    nextBtn: document.getElementById('next-btn'),
    todayBtn: document.getElementById('today-btn'),
    viewBtns: document.querySelectorAll('.view-btn'),

    // Modal
    modalOverlay: document.getElementById('class-modal'),
    openModalBtn: document.getElementById('add-class-btn'),
    closeModalBtn: document.getElementById('close-modal-btn'),
    cancelBtn: document.getElementById('cancel-btn'),
    classForm: document.getElementById('class-form'),
    modalTitle: document.getElementById('modal-title'),
    deleteBtn: document.getElementById('delete-btn'),

    // Form Inputs
    inputTitle: document.getElementById('class-title'),
    inputDate: document.getElementById('class-date'),
    inputStart: document.getElementById('class-start'),
    inputEnd: document.getElementById('class-end'),
    inputColor: document.querySelectorAll('input[name="class-color"]'),
    inputDesc: document.getElementById('class-desc'),
    inputCompleted: document.getElementById('class-completed'),
    inputId: document.getElementById('class-id')
};

// --- Constants ---
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

// --- Initialization ---
function init() {
    loadClasses();
    render();
    setupEventListeners();
}

// --- Data Persistence ---
function saveClasses() {
    localStorage.setItem('scheduler_classes', JSON.stringify(appState.classes));
}

function loadClasses() {
    const data = localStorage.getItem('scheduler_classes');
    if (data) {
        appState.classes = JSON.parse(data);
    }
}

function addOrUpdateClass(classData) {
    if (classData.id) {
        // Update
        const index = appState.classes.findIndex(c => c.id === classData.id);
        if (index !== -1) {
            appState.classes[index] = classData;
        }
    } else {
        // Add
        classData.id = crypto.randomUUID();
        appState.classes.push(classData);
    }
    saveClasses();
    render();
}

function deleteClass(id) {
    appState.classes = appState.classes.filter(c => c.id !== id);
    saveClasses();
    render();
}

// --- Date Utilities ---
function getStartOfWeek(date) {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1); // Adjust when day is Sunday
    return new Date(d.setDate(diff));
}

function isSameDay(d1, d2) {
    return d1.getFullYear() === d2.getFullYear() &&
        d1.getMonth() === d2.getMonth() &&
        d1.getDate() === d2.getDate();
}

// --- Rendering Logic ---
function render() {
    // Update Header
    const year = appState.currentDate.getFullYear();
    const month = MONTHS[appState.currentDate.getMonth()];

    if (appState.view === 'month') {
        elements.currentMonthYear.textContent = `${month} ${year}`;
        renderMonthView();
    } else {
        const startOfWeek = getStartOfWeek(new Date(appState.currentDate));
        const endOfWeek = new Date(startOfWeek);
        endOfWeek.setDate(endOfWeek.getDate() + 6);

        let headerText = `${MONTHS[startOfWeek.getMonth()]} ${startOfWeek.getDate()} - `;
        if (startOfWeek.getMonth() !== endOfWeek.getMonth()) {
            headerText += `${MONTHS[endOfWeek.getMonth()]} `;
        }
        headerText += `${endOfWeek.getDate()}`;
        elements.currentMonthYear.textContent = headerText;

        renderWeekView();
    }

    updateViewButtons();
}

function updateViewButtons() {
    elements.viewBtns.forEach(btn => {
        if (btn.dataset.view === appState.view) {
            btn.classList.add('active');
        } else {
            btn.classList.remove('active');
        }
    });
}

// --- Month View Renderer ---
function renderMonthView() {
    elements.calendarContainer.innerHTML = '';

    const grid = document.createElement('div');
    grid.className = 'month-view-grid';

    // Headers
    DAYS.forEach(day => {
        const header = document.createElement('div');
        header.className = 'day-header';
        header.textContent = day;
        grid.appendChild(header);
    });

    // Days Calculation
    const year = appState.currentDate.getFullYear();
    const month = appState.currentDate.getMonth();

    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);

    // Adjust for Monday start (0=Sun, 1=Mon...)
    // We want Mon=0, Sun=6
    let startDayIndex = firstDay.getDay() - 1;
    if (startDayIndex === -1) startDayIndex = 6;

    // Previous Month padding
    const prevMonthLastDay = new Date(year, month, 0).getDate();
    for (let i = startDayIndex; i > 0; i--) {
        const d = new Date(year, month - 1, prevMonthLastDay - i + 1);
        grid.appendChild(createDayCell(d, true));
    }

    // Current Month
    for (let i = 1; i <= lastDay.getDate(); i++) {
        const d = new Date(year, month, i);
        grid.appendChild(createDayCell(d, false));
    }

    // Next Month padding
    const totalCells = startDayIndex + lastDay.getDate();
    const rows = Math.ceil(totalCells / 7);
    const nextMonthPadding = (rows * 7) - totalCells;

    for (let i = 1; i <= nextMonthPadding; i++) {
        const d = new Date(year, month + 1, i);
        grid.appendChild(createDayCell(d, true));
    }

    elements.calendarContainer.appendChild(grid);
}

function createDayCell(date, isOtherMonth) {
    const cell = document.createElement('div');
    cell.className = `calendar-day ${isOtherMonth ? 'other-month' : ''}`;
    if (isSameDay(date, new Date())) cell.classList.add('today');

    cell.ondragover = (e) => handleDragOver(e);
    cell.ondrop = (e) => handleDropOnDay(e, date);

    // Click to add class
    cell.addEventListener('click', (e) => {
        if (e.target === cell || e.target.classList.contains('day-number')) {
            openModal(null, date);
        }
    });

    const dayNum = document.createElement('div');
    dayNum.className = 'day-number';
    dayNum.textContent = date.getDate();
    cell.appendChild(dayNum);

    // Render Classes
    const classesForDay = appState.classes.filter(c =>
        isSameDay(new Date(c.startTime), date)
    );

    classesForDay.sort((a, b) => new Date(a.startTime) - new Date(b.startTime));

    classesForDay.forEach(cls => {
        const block = document.createElement('div');
        block.className = `class-block ${cls.completed ? 'completed' : ''}`;
        block.style.backgroundColor = cls.color;
        block.textContent = `${formatTimeShort(cls.startTime)} ${cls.title}`;
        block.draggable = true;

        block.addEventListener('dragstart', (e) => handleDragStart(e, cls));
        block.addEventListener('click', (e) => {
            e.stopPropagation();
            openModal(cls);
        });

        cell.appendChild(block);
    });

    return cell;
}

// --- Week View Renderer ---
function renderWeekView() {
    elements.calendarContainer.innerHTML = '';

    const container = document.createElement('div');
    container.className = 'week-view-container';

    // Header Row
    const headerRow = document.createElement('div');
    headerRow.className = 'week-header';

    const startOfWeek = getStartOfWeek(new Date(appState.currentDate));

    for (let i = 0; i < 7; i++) {
        const d = new Date(startOfWeek);
        d.setDate(d.getDate() + i);

        const dayHeader = document.createElement('div');
        dayHeader.className = `week-header-day ${isSameDay(d, new Date()) ? 'today' : ''}`;
        dayHeader.innerHTML = `<span class="day-name">${DAYS[i]}</span><span class="day-date">${d.getDate()}</span>`;
        headerRow.appendChild(dayHeader);
    }
    container.appendChild(headerRow);

    // Scroll Area
    const scrollArea = document.createElement('div');
    scrollArea.className = 'week-grid-scroll';

    // Time Column
    const timeCol = document.createElement('div');
    timeCol.className = 'time-column';
    for (let i = 0; i < 24; i++) {
        const label = document.createElement('div');
        label.className = 'time-slot-label';
        label.style.top = `${i * 60}px`; // Absolute positioning relative to parent if needed, but flex stack is easier.
        // Actually, let's use flex stack with fixed height
        label.style.height = '60px';
        label.style.transform = 'translateY(-30px)'; // Shift up to align with line
        label.textContent = `${i === 0 ? '12' : (i > 12 ? i - 12 : i)} ${i < 12 ? 'AM' : 'PM'}`;

        // We need exact alignment. The grid lines are at 0, 60, 120... 
        // So the label '1 AM' should be at 60px.
        // Let's rely on the grid background of days-column for lines, and position labels absolutely?
        // Simpler: Just standard flow.
        timeCol.appendChild(label);
    }
    scrollArea.appendChild(timeCol);

    // Days Columns
    const daysContent = document.createElement('div');
    daysContent.className = 'days-column';

    for (let i = 0; i < 7; i++) {
        const d = new Date(startOfWeek);
        d.setDate(d.getDate() + i);

        const col = document.createElement('div');
        col.className = 'day-column';
        col.dataset.date = d.toISOString();

        col.ondragover = (e) => handleDragOver(e);
        col.ondrop = (e) => handleDropOnTimeSlot(e, d);

        col.addEventListener('click', (e) => {
            if (e.target === col) {
                // Calculate time based on click Y
                const rect = col.getBoundingClientRect();
                const offsetY = e.clientY - rect.top + col.scrollTop; // If scrollable
                // Actually scroll is on parent.
                const parentScroll = scrollArea.scrollTop;
                const relY = e.clientY - rect.top; // e.clientY is relative to viewport. rect.top is relative to viewport.
                // So relY is relative to the visible top of the column.
                // We need relative to the actual top (00:00).

                // Let's use layerY or similar if possible, or just calc closely.
                // The scrollArea scrolls, so the day-column moves up.
                // rect.top changes.

                const clickY = e.clientY - rect.top; // This is relative to the element's current visual top
                // Wait, rect.top already accounts for scroll? No.
                // If I scroll down, rect.top goes negative or becomes masked? 
                // scrollArea is the scroll container. daysContent is inside.
                // So day-column has full height (1440px).

                const hoverY = (e.pageY - (getElementOffset(col).top));
                const hour = Math.floor(hoverY / 60);

                const classDate = new Date(d);
                classDate.setHours(hour, 0, 0, 0);
                openModal(null, classDate);
            }
        });

        // Render Classes
        const classesForDay = appState.classes.filter(c =>
            isSameDay(new Date(c.startTime), d)
        );

        classesForDay.forEach(cls => {
            const start = new Date(cls.startTime);
            const end = new Date(cls.endTime);
            const startMinutes = start.getHours() * 60 + start.getMinutes();
            const durationMinutes = (end - start) / (1000 * 60);

            const block = document.createElement('div');
            block.className = `class-block-week ${cls.completed ? 'completed' : ''}`;
            block.style.top = `${startMinutes}px`;
            block.style.height = `${durationMinutes}px`;
            block.style.backgroundColor = cls.color;
            block.draggable = true;

            block.innerHTML = `
                <span class="class-time">${formatTimeShort(start)} - ${formatTimeShort(end)}</span>
                <span class="class-title">${cls.title}</span>
            `;

            block.addEventListener('dragstart', (e) => handleDragStart(e, cls));
            block.addEventListener('click', (e) => {
                e.stopPropagation();
                openModal(cls);
            });

            col.appendChild(block);
        });

        daysContent.appendChild(col);
    }

    scrollArea.appendChild(daysContent);
    container.appendChild(scrollArea);

    elements.calendarContainer.appendChild(container);

    // Scroll to 8 AM (480px) or current time - buffer
    const now = new Date();
    if (now.getHours() > 0) {
        scrollArea.scrollTop = (now.getHours() * 60) - 100;
    } else {
        scrollArea.scrollTop = 480;
    }

    // Current Time Line
    const weekStart = new Date(startOfWeek);
    const weekEnd = new Date(weekStart.getTime() + 7 * 24 * 60 * 60 * 1000);
    if (now >= weekStart && now < weekEnd) {
        renderCurrentTimeLine(daysContent, weekStart);
    }
}

function renderCurrentTimeLine(container, startOfWeek) {
    const now = new Date();
    const dayIndex = (now.getDay() + 6) % 7; // Mon=0, Sun=6

    const columns = container.querySelectorAll('.day-column');
    const todayColumn = columns[dayIndex];

    if (todayColumn) {
        const line = document.createElement('div');
        line.className = 'current-time-line';
        const minutes = now.getHours() * 60 + now.getMinutes();
        line.style.top = `${minutes}px`;

        const circle = document.createElement('div');
        circle.className = 'current-time-circle';
        line.appendChild(circle);

        todayColumn.appendChild(line);
    }
}

function getElementOffset(el) {
    const rect = el.getBoundingClientRect();
    const scrollLeft = window.pageXOffset || document.documentElement.scrollLeft;
    const scrollTop = window.pageYOffset || document.documentElement.scrollTop;
    return { top: rect.top + scrollTop, left: rect.left + scrollLeft }
}

function formatTimeShort(date) {
    return new Date(date).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

// --- Interaction Handlers ---

function handleDragStart(e, classObj) {
    appState.isDragging = true;
    appState.draggedClassId = classObj.id;
    e.dataTransfer.effectAllowed = 'move';
    // Transparent drag image or default
    e.target.classList.add('dragging');
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
}

function handleDropOnDay(e, date) {
    e.preventDefault();
    const cls = appState.classes.find(c => c.id === appState.draggedClassId);
    if (!cls) return;

    // Calculate new start/end times preserving duration and time of day
    const oldStart = new Date(cls.startTime);
    const oldEnd = new Date(cls.endTime);
    const duration = oldEnd - oldStart;

    const newStart = new Date(date);
    newStart.setHours(oldStart.getHours(), oldStart.getMinutes());

    const newEnd = new Date(newStart.getTime() + duration);

    cls.startTime = newStart.toISOString();
    cls.endTime = newEnd.toISOString();

    saveClasses();
    render();
}

function handleDropOnTimeSlot(e, date) {
    e.preventDefault();
    const cls = appState.classes.find(c => c.id === appState.draggedClassId);
    if (!cls) return;

    // Calculate time based on drop position
    const col = e.currentTarget;
    const scrollArea = document.querySelector('.week-grid-scroll'); // tricky if multiple

    // We need the Y position relative to the col top
    const rect = col.getBoundingClientRect();
    const offsetY = e.clientY - rect.top; // Relative to visible top
    // Drop logic in week view needs to account for scroll?
    // Only if rect.top changes. rect.top is responsive to scroll in parent?
    // No, col is inside scrollArea. If scrollArea scrolls down, col moves up. rect.top decreases.
    // e.clientY stays same. so offsetY increases. Correct.

    // BUT we need offset relative to the 00:00 mark.
    // If we scroll down 100px. rect.top moves up 100px.
    // offsetY = clickY - rect.top.
    // If click is at same visual spot on screen, and we scroll down, logic should change?
    // No. The content moves. e.target is the col.
    // The drop point is relative to the element (col) origin (0,0) which is 12:00 AM.
    // So we just need Y relative to element.

    // The closest approximation usually:
    // e.layerY is deprecated but often works.
    // Better: e.clientY - rect.top; (This gives visual offset).
    // Is the col element scrolling? OR is the parent scrolling?
    // Parent scrolls. Overflow auto.
    // So col.getBoundingClientRect().top changes.
    // Correct. So (e.clientY - rect.top) IS the Y coordinate inside the element starting from its top border.

    const clickY = e.clientY - rect.top;

    // Snap to 15 mins (15px) or 30 mins
    const rawMinutes = (clickY / 60) * 60;
    const snappedMinutes = Math.round(rawMinutes / 15) * 15;

    const newStart = new Date(date);
    newStart.setHours(0, snappedMinutes, 0, 0);

    const oldStart = new Date(cls.startTime);
    const oldEnd = new Date(cls.endTime);
    const duration = oldEnd - oldStart;

    const newEnd = new Date(newStart.getTime() + duration);

    cls.startTime = newStart.toISOString();
    cls.endTime = newEnd.toISOString();

    saveClasses();
    render();
}

// --- Modal Logic ---

function openModal(classObj = null, defaultDate = null) {
    elements.modalTitle.textContent = classObj ? 'Edit Class' : 'Add Class';
    elements.deleteBtn.classList.toggle('hidden', !classObj);

    if (classObj) {
        elements.inputId.value = classObj.id;
        elements.inputTitle.value = classObj.title;
        elements.inputDesc.value = classObj.description || '';
        elements.inputCompleted.checked = classObj.completed;

        const start = new Date(classObj.startTime);
        const end = new Date(classObj.endTime);

        elements.inputDate.valueAsDate = start; // Only supports UTC? verify
        // valueAsDate expects UTC.
        // Better to use string YYYY-MM-DD
        elements.inputDate.value = start.toISOString().split('T')[0];

        elements.inputStart.value = start.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' });
        elements.inputEnd.value = end.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' });

        setCheckedColor(classObj.color);
    } else {
        elements.inputId.value = '';
        elements.inputTitle.value = '';
        elements.inputDesc.value = '';
        elements.inputCompleted.checked = false;

        const d = defaultDate || new Date();
        elements.inputDate.value = d.toISOString().split('T')[0];

        // Default time: next hour
        const now = new Date();
        now.setMinutes(0);
        now.setHours(now.getHours() + 1);
        elements.inputStart.value = now.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' });

        now.setHours(now.getHours() + 1);
        elements.inputEnd.value = now.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' });

        setCheckedColor('#4F46E5'); // Default
    }

    elements.modalOverlay.classList.remove('hidden');
}

function closeModal() {
    elements.modalOverlay.classList.add('hidden');
}

function setCheckedColor(color) {
    elements.inputColor.forEach(input => {
        if (input.value === color) input.checked = true;
    });
}

function getCheckedColor() {
    let color = '#4F46E5';
    elements.inputColor.forEach(input => {
        if (input.checked) color = input.value;
    });
    return color;
}

// --- Event Listeners ---
function setupEventListeners() {
    elements.openModalBtn.addEventListener('click', () => openModal());
    elements.closeModalBtn.addEventListener('click', closeModal);
    elements.cancelBtn.addEventListener('click', closeModal);

    elements.classForm.addEventListener('submit', (e) => {
        e.preventDefault();

        // Construct Date Objects
        const dateStr = elements.inputDate.value;
        const startStr = elements.inputStart.value;
        const endStr = elements.inputEnd.value;

        const start = new Date(`${dateStr}T${startStr}`);
        const end = new Date(`${dateStr}T${endStr}`);

        if (end <= start) {
            alert('End time must be after start time.');
            return;
        }

        const classData = {
            id: elements.inputId.value || null,
            title: elements.inputTitle.value,
            description: elements.inputDesc.value,
            startTime: start.toISOString(),
            endTime: end.toISOString(),
            color: getCheckedColor(),
            completed: elements.inputCompleted.checked
        };

        addOrUpdateClass(classData);
        closeModal();
    });

    elements.deleteBtn.addEventListener('click', () => {
        if (confirm('Delete this class?')) {
            deleteClass(elements.inputId.value);
            closeModal();
        }
    });

    // View Switch
    elements.viewBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            appState.view = btn.dataset.view;
            render();
        });
    });

    // Navigation
    elements.prevBtn.addEventListener('click', () => {
        if (appState.view === 'month') {
            appState.currentDate.setMonth(appState.currentDate.getMonth() - 1);
        } else {
            appState.currentDate.setDate(appState.currentDate.getDate() - 7);
        }
        render();
    });

    elements.nextBtn.addEventListener('click', () => {
        if (appState.view === 'month') {
            appState.currentDate.setMonth(appState.currentDate.getMonth() + 1);
        } else {
            appState.currentDate.setDate(appState.currentDate.getDate() + 7);
        }
        render();
    });

    elements.todayBtn.addEventListener('click', () => {
        appState.currentDate = new Date();
        render();
    });

    // Close modal on click outside
    elements.modalOverlay.addEventListener('click', (e) => {
        if (e.target === elements.modalOverlay) closeModal();
    });
}

// Start
init();
