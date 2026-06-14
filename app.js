(function () {
  const STORAGE_KEY = "simple-habit-tracker-v1";
  const todayKey = toDateKey(new Date());
  const state = loadState();

  let selectedDate = todayKey;
  let visibleMonth = new Date();
  visibleMonth.setDate(1);

  const habitList = document.querySelector("#habit-list");
  const addForm = document.querySelector("#add-habit-form");
  const habitNameInput = document.querySelector("#habit-name");
  const selectedDateLabel = document.querySelector("#selected-date-label");
  const completedCount = document.querySelector("#completed-count");
  const totalCount = document.querySelector("#total-count");
  const calendarTitle = document.querySelector("#calendar-title");
  const calendarGrid = document.querySelector("#calendar-grid");
  const detailTitle = document.querySelector("#detail-title");
  const detailList = document.querySelector("#detail-list");

  addForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const name = habitNameInput.value.trim();
    if (!name) return;

    state.habits.push({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
      name,
      createdAt: todayKey,
      active: true,
    });

    habitNameInput.value = "";
    saveState();
    render();
  });

  document.querySelector("#prev-month").addEventListener("click", () => {
    visibleMonth.setMonth(visibleMonth.getMonth() - 1);
    renderCalendar();
  });

  document.querySelector("#next-month").addEventListener("click", () => {
    visibleMonth.setMonth(visibleMonth.getMonth() + 1);
    renderCalendar();
  });

  function loadState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (parsed && Array.isArray(parsed.habits) && parsed.records) {
        return parsed;
      }
    } catch (error) {
      console.warn("Could not load habit data", error);
    }

    return {
      habits: [],
      records: {},
    };
  }

  function saveState() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function getChecklistHabitsForDate(dateKey) {
    return state.habits.filter((habit) => habit.active && habit.createdAt <= dateKey);
  }

  function getHistoryHabitsForDate(dateKey) {
    const completed = getCompletedIds(dateKey);
    return state.habits.filter((habit) => {
      const isCurrentHabit = habit.active && habit.createdAt <= dateKey;
      const isPastDeletedRecord = habit.deletedAt && dateKey < habit.deletedAt && completed.has(habit.id);
      return isCurrentHabit || isPastDeletedRecord;
    });
  }

  function getCompletedIds(dateKey) {
    return new Set(state.records[dateKey] || []);
  }

  function setHabitDone(dateKey, habitId, isDone) {
    const completed = getCompletedIds(dateKey);
    if (isDone) {
      completed.add(habitId);
    } else {
      completed.delete(habitId);
    }

    const values = Array.from(completed);
    if (values.length) {
      state.records[dateKey] = values;
    } else {
      delete state.records[dateKey];
    }

    saveState();
    render();
  }

  function deleteHabit(habitId) {
    const habit = state.habits.find((item) => item.id === habitId);
    if (!habit) return;
    habit.active = false;
    habit.deletedAt = todayKey;
    saveState();
    render();
  }

  function render() {
    renderHeader();
    renderHabitList();
    renderCalendar();
    renderDetail();
  }

  function renderHeader() {
    const habits = getHistoryHabitsForDate(selectedDate);
    const completed = getCompletedIds(selectedDate);
    selectedDateLabel.textContent = formatFullDate(selectedDate);
    completedCount.textContent = habits.filter((habit) => completed.has(habit.id)).length;
    totalCount.textContent = `/ ${habits.length} 项`;
  }

  function renderHabitList() {
    const habits = getChecklistHabitsForDate(selectedDate);
    const completed = getCompletedIds(selectedDate);

    if (!habits.length) {
      habitList.innerHTML = `<div class="empty-state">还没有习惯。先添加一个今天想坚持的小目标吧。</div>`;
      return;
    }

    habitList.innerHTML = "";
    habits.forEach((habit) => {
      const item = document.createElement("div");
      const isDone = completed.has(habit.id);
      item.className = `habit-item${isDone ? " is-done" : ""}`;

      const checkButton = document.createElement("button");
      checkButton.className = "check-button";
      checkButton.type = "button";
      checkButton.textContent = "✓";
      checkButton.setAttribute("aria-label", `${isDone ? "取消完成" : "标记完成"} ${habit.name}`);
      checkButton.addEventListener("click", () => setHabitDone(selectedDate, habit.id, !isDone));

      const name = document.createElement("div");
      name.className = "habit-name";
      name.textContent = habit.name;

      const deleteButton = document.createElement("button");
      deleteButton.className = "delete-button";
      deleteButton.type = "button";
      deleteButton.textContent = "×";
      deleteButton.setAttribute("aria-label", `删除 ${habit.name}`);
      deleteButton.addEventListener("click", () => deleteHabit(habit.id));

      item.append(checkButton, name, deleteButton);
      habitList.append(item);
    });
  }

  function renderCalendar() {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const mondayIndex = (firstDay.getDay() + 6) % 7;

    calendarTitle.textContent = `${year}年${month + 1}月`;
    calendarGrid.innerHTML = "";

    for (let i = 0; i < mondayIndex; i += 1) {
      const empty = document.createElement("div");
      empty.className = "day-cell is-empty";
      calendarGrid.append(empty);
    }

    for (let day = 1; day <= lastDay.getDate(); day += 1) {
      const dateKey = toDateKey(new Date(year, month, day));
      const habits = getHistoryHabitsForDate(dateKey);
      const completed = getCompletedIds(dateKey);
      const doneCount = habits.filter((habit) => completed.has(habit.id)).length;

      const button = document.createElement("button");
      button.type = "button";
      button.className = [
        "day-cell",
        dateKey === todayKey ? "is-today" : "",
        dateKey === selectedDate ? "is-selected" : "",
        doneCount ? "has-record" : "",
      ].filter(Boolean).join(" ");
      button.setAttribute("aria-label", `${formatFullDate(dateKey)}，完成 ${doneCount} 项`);
      button.innerHTML = `
        <span class="day-number">${day}</span>
        <span class="day-count">${doneCount}/${habits.length}</span>
      `;
      button.addEventListener("click", () => {
        selectedDate = dateKey;
        visibleMonth = new Date(year, month, 1);
        render();
      });

      calendarGrid.append(button);
    }
  }

  function renderDetail() {
    const habits = getHistoryHabitsForDate(selectedDate);
    const completed = getCompletedIds(selectedDate);
    detailTitle.textContent = `${formatFullDate(selectedDate)}记录`;

    if (!habits.length) {
      detailList.innerHTML = `<div class="empty-state">这一天还没有可打卡的习惯。</div>`;
      return;
    }

    detailList.className = "detail-list";
    detailList.innerHTML = "";
    habits.forEach((habit) => {
      const done = completed.has(habit.id);
      const row = document.createElement("div");
      row.className = "detail-row";
      row.innerHTML = `
        <span>${escapeHtml(habit.name)}</span>
        <span class="detail-status${done ? " is-done" : ""}">${done ? "已完成" : "未完成"}</span>
      `;
      detailList.append(row);
    });
  }

  function toDateKey(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }

  function formatFullDate(dateKey) {
    const [year, month, day] = dateKey.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return new Intl.DateTimeFormat("zh-CN", {
      month: "long",
      day: "numeric",
      weekday: "long",
    }).format(date);
  }

  function escapeHtml(value) {
    return value.replace(/[&<>"']/g, (char) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    })[char]);
  }

  render();
})();
