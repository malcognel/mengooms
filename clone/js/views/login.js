// Sign in / sign up: Apple, Google (demo accounts for now) and email + password.
import { LANDING } from '../core/router.js';
import { Auth } from '../core/auth.js';
import { icon } from '../ui/icons.js';
import { toast } from '../ui/overlay.js';
import { mount } from './support.js';

export const LoginView = {
  render() {
    const host = mount('login', { narrow: true });
    let signUp = false;
    let busy = false;

    host.innerHTML = `
      <div class="login">
        <div class="login-title">MENGOOMS</div>
        <div class="login-subtitle">Track your pottery across devices</div>
        <div class="login-form">
          <button class="auth-btn auth-btn--apple" data-provider="apple">${icon('apple', 20)}Sign in with Apple</button>
          <button class="auth-btn auth-btn--google" data-provider="google">${icon('google', 20)}Sign in with Google</button>
          <div class="divider">or</div>
          <form id="email-form" novalidate>
            <div class="form-group"><input type="email" class="form-input" name="email" placeholder="Email address" autocomplete="email"></div>
            <div class="form-group"><input type="password" class="form-input" name="password" placeholder="Password" autocomplete="current-password"></div>
            <div class="form-error hidden" id="login-error" role="alert"></div>
            <button type="submit" class="btn btn-primary btn-block" id="submit" style="margin-top:8px">Sign In</button>
            <div class="login-switch"><button type="button" id="toggle">Don't have an account? Sign up</button></div>
          </form>
          <div class="login-footer"><p>Your data syncs to your account on every device you sign in on.</p></div>
        </div>
      </div>`;

    const error = host.querySelector('#login-error');
    const submit = host.querySelector('#submit');
    const showError = (msg) => { error.textContent = msg; error.classList.toggle('hidden', !msg); };
    const setBusy = (on) => { busy = on; host.querySelectorAll('button').forEach((b) => { b.disabled = on; }); };

    const attempt = async (fn) => {
      if (busy) return;
      showError('');
      setBusy(true);
      try {
        await fn();
        window.location.hash = LANDING;
      } catch (e) {
        showError(e.message);
        setBusy(false);
      }
    };

    host.querySelectorAll('[data-provider]').forEach((b) => {
      b.onclick = () => attempt(() => Auth.signInWithProvider(b.dataset.provider));
    });

    host.querySelector('#toggle').onclick = () => {
      signUp = !signUp;
      submit.textContent = signUp ? 'Sign Up' : 'Sign In';
      host.querySelector('#toggle').textContent = signUp ? 'Already have an account? Sign in' : "Don't have an account? Sign up";
      showError('');
    };

    host.querySelector('#email-form').onsubmit = (e) => {
      e.preventDefault();
      const { email, password } = e.target.elements;
      if (!email.value.trim() || !password.value) return showError('Please enter email and password.');
      attempt(async () => {
        if (signUp) {
          await Auth.signUpWithEmail(email.value, password.value);
          toast('Welcome to MENGOOMS!');
        } else {
          await Auth.signInWithEmail(email.value, password.value);
        }
      });
    };
  },
};
