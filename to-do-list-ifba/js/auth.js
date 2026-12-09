(function () {
  'use strict';

  const api = window.TodoAPI;
  const token = api.getToken();
  const isAuthPage = document.body.classList.contains('auth-page');
  if (token && isAuthPage) {
    window.location.replace('index.html');
    return;
  }

  function showFeedback(element, message, type = 'error') {
    element.textContent = message;
    element.className = `form-feedback is-visible ${type === 'success' ? 'is-success' : 'is-error'}`;
  }

  const loginForm = document.querySelector('#login-form');
  if (loginForm) {
    const feedback = document.querySelector('#login-feedback');
    loginForm.addEventListener('submit', async event => {
      event.preventDefault();
      feedback.textContent = '';
      const submitButton = loginForm.querySelector('button[type="submit"]');
      const formData = new FormData(loginForm);
      const credentials = {
        username: String(formData.get('username') || '').trim(),
        password: String(formData.get('password') || '')
      };

      submitButton.disabled = true;
      submitButton.classList.add('is-loading');
      submitButton.querySelector('span:first-child').textContent = 'Entrando…';

      try {
        await api.loginUser(credentials);
        window.location.replace('index.html');
      } catch (error) {
        showFeedback(feedback, error.message);
      } finally {
        submitButton.disabled = false;
        submitButton.classList.remove('is-loading');
        submitButton.querySelector('span:first-child').textContent = 'Entrar';
      }
    });
  }

  const registerForm = document.querySelector('#register-form');
  if (registerForm) {
    const feedback = document.querySelector('#register-feedback');
    registerForm.addEventListener('submit', async event => {
      event.preventDefault();
      feedback.textContent = '';
      const submitButton = registerForm.querySelector('button[type="submit"]');
      const formData = new FormData(registerForm);
      const data = {
        username: String(formData.get('username') || '').trim(),
        email: String(formData.get('email') || '').trim(),
        password: String(formData.get('password') || '')
      };

      if (data.username.length < 2) {
        showFeedback(feedback, 'Informe um nome de usuário com pelo menos 2 caracteres.');
        return;
      }

      submitButton.disabled = true;
      submitButton.classList.add('is-loading');
      submitButton.querySelector('span:first-child').textContent = 'Criando conta…';

      try {
        await api.registerUser(data);
        showFeedback(feedback, 'Cadastro realizado! Sua sessão já está ativa. Bem-vindo ao Macacos FC.', 'success');
        window.setTimeout(() => window.location.assign('index.html'), 1000);
      } catch (error) {
        showFeedback(feedback, error.message);
      } finally {
        submitButton.disabled = false;
        submitButton.classList.remove('is-loading');
        submitButton.querySelector('span:first-child').textContent = 'Criar minha conta';
      }
    });
  }
})();
