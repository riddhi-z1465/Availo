import { signInWithEmail, signUpWithEmail, signInWithGoogle } from './firebase.js';

// Footer year
document.getElementById('year').textContent = new Date().getFullYear();

const form = document.getElementById('auth-form');
const emailInput = document.getElementById('email');
const passwordInput = document.getElementById('password');
const signupBtn = document.getElementById('email-signup');
const errorBox = document.getElementById('auth-error');
const googleBtn = document.getElementById('google-btn');

function validEmail(v){ return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); }
function clearError(){ errorBox.textContent=''; errorBox.style.display='none'; }
function showError(msg){
  errorBox.textContent = msg;
  errorBox.style.display = 'block';
}

form.addEventListener('submit', async (e)=>{
  e.preventDefault();
  clearError();
  const email = emailInput.value.trim();
  const pass = passwordInput.value.trim();
  if(!validEmail(email)) return showError('Enter a valid email address.');
  if(pass.length < 6) return showError('Password must be at least 6 characters.');
  form.querySelector('#email-signin').disabled = true;
  try{
    await signInWithEmail(email, pass);
    window.location.href = './index.html';
  }catch(err){
    const code = err?.code || '';
    if(code.includes('auth/user-not-found')) showError('No account found. Use Create account.');
    else if(code.includes('auth/wrong-password')) showError('Incorrect password.');
    else if(code.includes('auth/too-many-requests')) showError('Too many attempts. Try again later.');
    else showError(err?.message || 'Failed to sign in');
  }
  form.querySelector('#email-signin').disabled = false;
});

signupBtn.addEventListener('click', async ()=>{
  clearError();
  const email = emailInput.value.trim();
  const pass = passwordInput.value.trim();
  if(!validEmail(email)) return showError('Enter a valid email address.');
  if(pass.length < 6) return showError('Password must be at least 6 characters.');
  signupBtn.disabled = true;
  try{
    await signUpWithEmail(email, pass);
    window.location.href = './index.html';
  }catch(err){
    const code = err?.code || '';
    if(code.includes('auth/email-already-in-use')) showError('Email already in use. Try signing in instead.');
    else if(code.includes('auth/invalid-email')) showError('Enter a valid email address.');
    else showError(err?.message || 'Failed to create account');
  }
  signupBtn.disabled = false;
});

googleBtn.addEventListener('click', async ()=>{
  clearError();
  try{
    await signInWithGoogle();
    window.location.href = './index.html';
  }catch(err){
    showError(err?.message || 'Google sign-in failed');
  }
});

// Optional: could add auth state redirect here if needed
