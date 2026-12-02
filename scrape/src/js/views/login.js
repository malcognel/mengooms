const LoginView = {
  el: () => document.getElementById('view-login'),

  render() {
    const el = this.el();
    el.classList.remove('hidden');
    el.innerHTML = `
      <div class="login-container">
        <div class="login-title">Pottery Pal</div>
        <div class="login-subtitle">Track your pottery across devices</div>
        <div class="login-form">
          <button class="auth-btn auth-btn-apple" id="btn-apple">
            <svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.8-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z"/></svg>
            Sign in with Apple
          </button>
          <button class="auth-btn auth-btn-google" id="btn-google">
            <svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
            Sign in with Google
          </button>
          <div class="divider">or</div>
          <div id="email-form">
            <div class="form-group">
              <input type="email" class="form-input" id="email-input" placeholder="Email address" autocomplete="email">
            </div>
            <div class="form-group">
              <input type="password" class="form-input" id="password-input" placeholder="Password" autocomplete="current-password">
            </div>
            <div id="login-error" class="error-msg hidden"></div>
            <button class="btn btn-primary btn-full" id="btn-email-sign-in" style="margin-top:8px">Sign In</button>
            <div style="text-align:center; margin-top:12px">
              <button id="btn-toggle-signup" style="background:none;border:none;color:var(--accent);font-size:14px;cursor:pointer;font-family:var(--font)">
                Don't have an account? Sign up
              </button>
            </div>
          </div>
          <div class="login-footer">
            <p>Free accounts keep data in this browser only.</p>
            <p style="margin-top:4px">Pro subscribers sync across iPhone and web.</p>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-apple').onclick = async () => {
      try { await Auth.signInWithApple(); }
      catch (e) { this.showError(e.message); }
    };

    document.getElementById('btn-google').onclick = async () => {
      try { await Auth.signInWithGoogle(); }
      catch (e) { this.showError(e.message); }
    };

    let isSignUp = false;
    document.getElementById('btn-toggle-signup').onclick = () => {
      isSignUp = !isSignUp;
      document.getElementById('btn-email-sign-in').textContent = isSignUp ? 'Sign Up' : 'Sign In';
      document.getElementById('btn-toggle-signup').textContent = isSignUp
        ? 'Already have an account? Sign in'
        : "Don't have an account? Sign up";
    };

    document.getElementById('btn-email-sign-in').onclick = async () => {
      const email = document.getElementById('email-input').value.trim();
      const password = document.getElementById('password-input').value;
      if (!email || !password) {
        this.showError('Please enter email and password.');
        return;
      }
      try {
        if (isSignUp) {
          await Auth.signUpWithEmail(email, password);
          App.showToast('Check your email to confirm your account.');
        } else {
          await Auth.signInWithEmail(email, password);
        }
      } catch (e) {
        this.showError(e.message);
      }
    };

    document.getElementById('password-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') document.getElementById('btn-email-sign-in').click();
    });
  },

  showError(msg) {
    const el = document.getElementById('login-error');
    el.textContent = msg;
    el.classList.remove('hidden');
  },

  cleanup() {}
};

window.LoginView = LoginView;
