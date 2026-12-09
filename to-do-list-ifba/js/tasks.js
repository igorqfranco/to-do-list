(function () {
  'use strict';

  const api = window.TodoAPI;
  const token = api.getToken();
  if (!token) {
    window.location.replace('login.html');
    return;
  }

  const elements = {
    list: document.querySelector('#task-list'),
    listFeedback: document.querySelector('#list-feedback'),
    taskForm: document.querySelector('#new-task-form'),
    taskFeedback: document.querySelector('#task-feedback'),
    title: document.querySelector('#task-title'),
    description: document.querySelector('#task-description'),
    total: document.querySelector('#total-count'),
    pending: document.querySelector('#pending-count'),
    completed: document.querySelector('#completed-count'),
    allTabCount: document.querySelector('#all-tab-count'),
    refresh: document.querySelector('#refresh-button'),
    addFixtures: document.querySelector('#add-fixtures-button'),
    logout: document.querySelector('#logout-button'),
    greeting: document.querySelector('#user-greeting'),
    editDialog: document.querySelector('#edit-dialog'),
    editForm: document.querySelector('#edit-task-form'),
    editId: document.querySelector('#edit-task-id'),
    editTitle: document.querySelector('#edit-task-name'),
    editDescription: document.querySelector('#edit-task-description'),
    editFeedback: document.querySelector('#edit-feedback'),
    closeEdit: document.querySelector('#close-edit-button'),
    cancelEdit: document.querySelector('#cancel-edit-button'),
    scoreDialog: document.querySelector('#score-dialog'),
    scoreForm: document.querySelector('#score-form'),
    scoreId: document.querySelector('#score-task-id'),
    scoreMatchName: document.querySelector('#score-match-name'),
    scoreHomeLabel: document.querySelector('#score-home-label'),
    scoreAwayLabel: document.querySelector('#score-away-label'),
    scoreHome: document.querySelector('#score-home'),
    scoreAway: document.querySelector('#score-away'),
    scoreFeedback: document.querySelector('#score-feedback'),
    closeScore: document.querySelector('#close-score-button'),
    cancelScore: document.querySelector('#cancel-score-button'),
    toast: document.querySelector('#toast')
  };

  let tasks = [];
  let currentFilter = 'all';
  let toastTimer = null;

  const SCORE_MARKER_PATTERN = /(?:\r?\n)?\[\[MFC_SCORE:(\d{1,2})-(\d{1,2})\]\]\s*$/;

  const openingFixtures = [
    { title: 'JOGO • Macacos FC x Atlético Cuscuz', description: '06/12/2026 • 16h00\nEstádio: Arena Bananal\nMandante: Macacos FC' },
    { title: 'JOGO • Real Gororoba x Macacos FC', description: '13/12/2026 • 15h30\nEstádio: Caldeirão da Gororoba\nMandante: Real Gororoba' },
    { title: 'JOGO • Macacos FC x Deportivo Gambá', description: '20/12/2026 • 17h00\nEstádio: Arena Bananal\nMandante: Macacos FC' },
    { title: 'JOGO • União dos Periquitos x Macacos FC', description: '10/01/2027 • 16h00\nEstádio: Ninho dos Periquitos\nMandante: União dos Periquitos' },
    { title: 'JOGO • Macacos FC x Bananense EC', description: '17/01/2027 • 16h00\nEstádio: Arena Bananal\nMandante: Macacos FC' }
  ];

  const storedUser = api.readStoredUser();
  if (storedUser.name) elements.greeting.textContent = `Olá, ${storedUser.name}`;
  else if (storedUser.email) elements.greeting.textContent = storedUser.email;

  function setFeedback(element, message, type = 'error') {
    element.textContent = message;
    element.className = `form-feedback is-visible ${type === 'success' ? 'is-success' : 'is-error'}`;
  }

  function clearFeedback(element) {
    element.textContent = '';
    element.className = 'form-feedback';
  }

  function showToast(message, type = 'success') {
    elements.toast.textContent = message;
    elements.toast.className = `toast is-visible ${type === 'error' ? 'toast-error' : ''}`;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => elements.toast.classList.remove('is-visible'), 3200);
  }

  function isFixture(task) {
    return task.title.startsWith('JOGO • ') || /\s+(?:x|vs\.?)\s+/i.test(task.title);
  }

  function getFixtureTeams(task) {
    const cleanTitle = task.title.replace(/^JOGO • /, '').trim();
    const teams = cleanTitle.split(/\s+(?:x|vs\.?)\s+/i);
    if (teams.length === 2) return { home: teams[0].trim(), away: teams[1].trim() };
    return { home: 'Mandante', away: 'Visitante' };
  }

  function readScore(description = '') {
    const match = String(description).match(SCORE_MARKER_PATTERN);
    if (!match) return null;
    return { home: Number(match[1]), away: Number(match[2]) };
  }

  function cleanDescription(description = '') {
    return String(description).replace(SCORE_MARKER_PATTERN, '').trim();
  }

  function descriptionWithScore(description, score) {
    const clean = cleanDescription(description);
    if (!score) return clean;
    const marker = `[[MFC_SCORE:${score.home}-${score.away}]]`;
    return clean ? `${clean}\n${marker}` : marker;
  }

  function updateSummary() {
    const completedCount = tasks.filter(task => task.completed).length;
    elements.total.textContent = String(tasks.length).padStart(2, '0');
    elements.pending.textContent = String(tasks.length - completedCount).padStart(2, '0');
    elements.completed.textContent = String(completedCount).padStart(2, '0');
    elements.allTabCount.textContent = String(tasks.length);
  }

  function createTaskElement(task) {
    const item = document.createElement('li');
    const fixture = isFixture(task);
    const score = fixture ? readScore(task.description) : null;
    item.className = `task-item${task.completed ? ' is-completed' : ''}${fixture ? ' is-fixture' : ''}${score ? ' has-score' : ''}`;
    item.dataset.taskId = task.id;

    const main = document.createElement('div');
    main.className = 'task-main';

    const checkbox = document.createElement('input');
    checkbox.className = 'task-checkbox';
    checkbox.type = 'checkbox';
    checkbox.checked = task.completed;
    checkbox.disabled = Boolean(score);
    checkbox.id = `task-check-${task.id}`;
    checkbox.dataset.action = 'toggle';
    checkbox.setAttribute('aria-label', score ? `Partida finalizada com placar registrado: ${task.title}` : `Marcar ${task.title} como ${task.completed ? 'pendente' : 'realizada'}`);

    const textWrap = document.createElement('div');
    textWrap.className = 'task-copy';
    if (fixture) {
      const badge = document.createElement('span');
      badge.className = 'fixture-badge';
      badge.textContent = score ? 'PARTIDA FINALIZADA' : task.completed ? 'JOGO REALIZADO' : 'PRÓXIMA PARTIDA';
      textWrap.append(badge);
    }

    const title = document.createElement('label');
    title.className = 'task-title';
    title.htmlFor = checkbox.id;
    title.textContent = task.title ? task.title.replace(/^JOGO • /, '') : 'Evento sem nome';
    textWrap.append(title);

    const visibleDescription = cleanDescription(task.description);
    if (visibleDescription) {
      const description = document.createElement('p');
      description.className = `task-description${fixture ? ' fixture-details' : ''}`;
      description.textContent = visibleDescription;
      textWrap.append(description);
    }

    if (score) {
      const scoreLine = document.createElement('div');
      scoreLine.className = 'task-scoreline';
      const scoreCaption = document.createElement('span');
      scoreCaption.textContent = 'PLACAR FINAL';
      const scoreValue = document.createElement('strong');
      scoreValue.textContent = `${score.home} × ${score.away}`;
      scoreLine.append(scoreCaption, scoreValue);
      textWrap.append(scoreLine);
    }

    main.append(checkbox, textWrap);

    const actions = document.createElement('div');
    actions.className = 'task-actions';

    if (fixture) {
      const scoreButton = document.createElement('button');
      scoreButton.type = 'button';
      scoreButton.className = 'task-action task-score-action';
      scoreButton.dataset.action = 'score';
      scoreButton.textContent = score ? 'Editar placar' : 'Registrar placar';
      scoreButton.setAttribute('aria-label', `${score ? 'Editar' : 'Registrar'} placar de ${task.title}`);
      actions.append(scoreButton);
    }

    const editButton = document.createElement('button');
    editButton.type = 'button';
    editButton.className = 'task-action';
    editButton.dataset.action = 'edit';
    editButton.textContent = 'Editar';
    editButton.setAttribute('aria-label', `Editar evento ${task.title}`);

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'task-action task-delete';
    deleteButton.dataset.action = 'delete';
    deleteButton.textContent = 'Excluir';
    deleteButton.setAttribute('aria-label', `Excluir evento ${task.title}`);
    actions.append(editButton, deleteButton);

    item.append(main, actions);
    return item;
  }

  function renderTasks() {
    elements.list.replaceChildren();
    const visibleTasks = tasks.filter(task => {
      if (currentFilter === 'pending') return !task.completed;
      if (currentFilter === 'completed') return task.completed;
      return true;
    });

    if (visibleTasks.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-state';
      const icon = document.createElement('span');
      icon.className = 'empty-icon';
      icon.textContent = currentFilter === 'completed' ? '✓' : '＋';
      const heading = document.createElement('strong');
      heading.textContent = currentFilter === 'completed' ? 'Nenhum evento realizado ainda' : currentFilter === 'pending' ? 'Tudo em dia por aqui' : 'A temporada começa aqui';
      const detail = document.createElement('p');
      detail.textContent = currentFilter === 'all' ? 'Adicione eventos ou carregue o calendário de jogos do Macacos FC.' : 'Quando houver eventos nesta categoria, eles aparecerão aqui.';
      empty.append(icon, heading, detail);
      elements.list.append(empty);
    } else {
      visibleTasks.forEach(task => elements.list.append(createTaskElement(task)));
    }

    updateSummary();
  }

  async function loadTasks({ quiet = false } = {}) {
    elements.refresh.disabled = true;
    if (!quiet) {
      elements.listFeedback.textContent = 'Buscando suas tarefas no servidor…';
      elements.listFeedback.className = 'list-feedback is-visible';
      elements.list.replaceChildren();
      const loading = document.createElement('li');
      loading.className = 'list-placeholder';
      loading.textContent = 'Carregando suas tarefas…';
      elements.list.append(loading);
    }

    try {
      tasks = await api.getTasks();
      elements.listFeedback.textContent = '';
      elements.listFeedback.className = 'list-feedback';
      renderTasks();
    } catch (error) {
      elements.list.replaceChildren();
      const failed = document.createElement('li');
      failed.className = 'empty-state empty-error';
      const heading = document.createElement('strong');
      heading.textContent = 'Não foi possível carregar suas tarefas';
      const detail = document.createElement('p');
      detail.textContent = error.message;
      const retry = document.createElement('button');
      retry.type = 'button';
      retry.className = 'button button-secondary retry-button';
      retry.textContent = 'Tentar novamente';
      retry.addEventListener('click', () => loadTasks());
      failed.append(heading, detail, retry);
      elements.list.append(failed);
      elements.listFeedback.textContent = '';
      elements.listFeedback.className = 'list-feedback';
      updateSummary();
    } finally {
      elements.refresh.disabled = false;
    }
  }

  elements.taskForm.addEventListener('submit', async event => {
    event.preventDefault();
    clearFeedback(elements.taskFeedback);
    const title = elements.title.value.trim();
    const description = elements.description.value.trim();
    if (!title) {
      setFeedback(elements.taskFeedback, 'O nome do evento não pode ficar vazio.');
      elements.title.focus();
      return;
    }

    const button = elements.taskForm.querySelector('button[type="submit"]');
    button.disabled = true;
    button.classList.add('is-loading');
    try {
      await api.createTask({ title, description });
      elements.taskForm.reset();
      await loadTasks({ quiet: true });
      showToast('Evento adicionado à agenda.');
      elements.title.focus();
    } catch (error) {
      setFeedback(elements.taskFeedback, error.message);
    } finally {
      button.disabled = false;
      button.classList.remove('is-loading');
    }
  });

  elements.list.addEventListener('change', async event => {
    const checkbox = event.target.closest('input[data-action="toggle"]');
    if (!checkbox) return;
    const item = checkbox.closest('[data-task-id]');
    const task = tasks.find(entry => entry.id === item?.dataset.taskId);
    if (!task) return;

    checkbox.disabled = true;
    try {
      await api.updateTask(task, { completed: checkbox.checked });
      task.completed = checkbox.checked;
      renderTasks();
      showToast(task.completed ? 'Evento marcado como realizado.' : 'Evento voltou para próximos.');
    } catch (error) {
      checkbox.checked = task.completed;
      showToast(error.message, 'error');
      checkbox.disabled = false;
    }
  });

  function openEditDialog(task) {
    elements.editId.value = task.id;
    elements.editTitle.value = task.title.replace(/^JOGO • /, '');
    elements.editDescription.value = cleanDescription(task.description);
    clearFeedback(elements.editFeedback);
    elements.editDialog.showModal();
    elements.editTitle.focus();
  }

  function openScoreDialog(task) {
    const teams = getFixtureTeams(task);
    const score = readScore(task.description);
    elements.scoreId.value = task.id;
    elements.scoreMatchName.textContent = `${teams.home} × ${teams.away}`;
    elements.scoreHomeLabel.textContent = teams.home;
    elements.scoreAwayLabel.textContent = teams.away;
    elements.scoreHome.value = score ? String(score.home) : '';
    elements.scoreAway.value = score ? String(score.away) : '';
    clearFeedback(elements.scoreFeedback);
    elements.scoreDialog.showModal();
    elements.scoreHome.focus();
  }

  elements.list.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const item = button.closest('[data-task-id]');
    const task = tasks.find(entry => entry.id === item?.dataset.taskId);
    if (!task) return;

    if (button.dataset.action === 'score') {
      openScoreDialog(task);
    } else if (button.dataset.action === 'edit') {
      openEditDialog(task);
    } else if (button.dataset.action === 'delete') {
      const eventName = task.title.replace(/^JOGO • /, '');
      const confirmed = window.confirm(`Tem certeza de que deseja remover “${eventName}” da agenda? Essa ação não pode ser desfeita.`);
      if (confirmed) removeTask(task.id, button);
    }
  });

  elements.scoreForm.addEventListener('submit', async event => {
    event.preventDefault();
    clearFeedback(elements.scoreFeedback);

    const id = elements.scoreId.value;
    const task = tasks.find(entry => entry.id === id);
    const homeScore = Number(elements.scoreHome.value);
    const awayScore = Number(elements.scoreAway.value);
    if (!task) {
      setFeedback(elements.scoreFeedback, 'Não encontrei essa partida na agenda. Atualize a página e tente novamente.');
      return;
    }
    if (!Number.isInteger(homeScore) || !Number.isInteger(awayScore) || homeScore < 0 || awayScore < 0 || homeScore > 99 || awayScore > 99) {
      setFeedback(elements.scoreFeedback, 'Informe dois placares inteiros entre 0 e 99.');
      return;
    }

    const button = elements.scoreForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const description = descriptionWithScore(task.description, { home: homeScore, away: awayScore });
      await api.updateTask(task, { description, completed: true });
      task.description = description;
      task.completed = true;
      elements.scoreDialog.close();
      renderTasks();
      const teams = getFixtureTeams(task);
      showToast(`Resultado salvo: ${teams.home} ${homeScore} × ${awayScore} ${teams.away}.`);
    } catch (error) {
      setFeedback(elements.scoreFeedback, error.message);
    } finally {
      button.disabled = false;
    }
  });

  async function removeTask(taskId, button) {
    button.disabled = true;
    try {
      await api.deleteTask(taskId);
      tasks = tasks.filter(task => task.id !== taskId);
      renderTasks();
      showToast('Evento removido da agenda.');
    } catch (error) {
      button.disabled = false;
      showToast(error.message, 'error');
    }
  }

  elements.editForm.addEventListener('submit', async event => {
    event.preventDefault();
    clearFeedback(elements.editFeedback);
    const id = elements.editId.value;
    const task = tasks.find(entry => entry.id === id);
    const title = elements.editTitle.value.trim();
    const savedTitle = task?.title.startsWith('JOGO • ') ? `JOGO • ${title.replace(/^JOGO • /, '')}` : title;
    const cleanText = elements.editDescription.value.trim();
    if (!task) {
      setFeedback(elements.editFeedback, 'Não encontrei esse evento na lista atual. Atualize a página e tente novamente.');
      return;
    }
    if (!title) {
      setFeedback(elements.editFeedback, 'O nome do evento não pode ficar vazio.');
      elements.editTitle.focus();
      return;
    }

    const button = elements.editForm.querySelector('button[type="submit"]');
    button.disabled = true;
    try {
      const description = descriptionWithScore(cleanText, readScore(task.description));
      await api.updateTask(task, { title: savedTitle, description });
      task.title = savedTitle;
      task.description = description;
      elements.editDialog.close();
      renderTasks();
      showToast('Alterações salvas.');
    } catch (error) {
      setFeedback(elements.editFeedback, error.message);
    } finally {
      button.disabled = false;
    }
  });

  function closeEditDialog() {
    if (elements.editDialog.open) elements.editDialog.close();
  }
  elements.closeEdit.addEventListener('click', closeEditDialog);
  elements.cancelEdit.addEventListener('click', closeEditDialog);
  elements.editDialog.addEventListener('click', event => {
    if (event.target === elements.editDialog) closeEditDialog();
  });

  function closeScoreDialog() {
    if (elements.scoreDialog.open) elements.scoreDialog.close();
  }
  elements.closeScore.addEventListener('click', closeScoreDialog);
  elements.cancelScore.addEventListener('click', closeScoreDialog);
  elements.scoreDialog.addEventListener('click', event => {
    if (event.target === elements.scoreDialog) closeScoreDialog();
  });

  document.querySelectorAll('.filter-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      currentFilter = tab.dataset.filter;
      document.querySelectorAll('.filter-tab').forEach(item => {
        const active = item === tab;
        item.classList.toggle('is-active', active);
        item.setAttribute('aria-pressed', String(active));
      });
      renderTasks();
    });
  });

  elements.refresh.addEventListener('click', () => loadTasks());

  elements.addFixtures.addEventListener('click', async () => {
    elements.addFixtures.disabled = true;
    elements.addFixtures.classList.add('is-loading');
    let added = 0;
    try {
      tasks = await api.getTasks();
      renderTasks();
      const existingTitles = new Set(tasks.map(task => task.title));
      const missingFixtures = openingFixtures.filter(fixture => !existingTitles.has(fixture.title));

      if (missingFixtures.length === 0) {
        showToast('Os cinco jogos já estão na sua agenda.');
        return;
      }

      const confirmed = window.confirm(`Adicionar ${missingFixtures.length} jogos fictícios do Macacos FC à sua agenda? Os eventos serão salvos na sua conta da API.`);
      if (!confirmed) return;

      for (const fixture of missingFixtures) {
        await api.createTask(fixture);
        added += 1;
      }
      await loadTasks({ quiet: true });
      showToast(`${added} ${added === 1 ? 'jogo adicionado' : 'jogos adicionados'} à agenda.`);
    } catch (error) {
      if (added > 0) await loadTasks({ quiet: true });
      showToast(added > 0 ? `${added} jogo(s) adicionado(s). Falha ao adicionar os próximos: ${error.message}` : error.message, 'error');
    } finally {
      elements.addFixtures.disabled = false;
      elements.addFixtures.classList.remove('is-loading');
    }
  });

  elements.logout.addEventListener('click', () => {
    api.clearSession();
    window.location.replace('login.html');
  });

  loadTasks();
})();
