(function () {
  const $ = (id) => document.getElementById(id);
  const KEY = 'tarbiyahExam';
  let exam = null;
  let timer = null;
  let sending = false;

  function say(text) { $('message').textContent = text || ''; }

  function save() {
    try { sessionStorage.setItem(KEY, JSON.stringify(exam)); } catch (e) {}
  }

  async function api(data) {
    const url = (window.CONFIG && window.CONFIG.apiUrl) || '';
    if (!url) throw new Error('The exam is not set up yet. Add the web app link in config.js.');
    let json;
    try {
      // A plain text body works with Apps Script without extra browser checks.
      const res = await fetch(url, { method: 'POST', body: JSON.stringify(data) });
      json = await res.json();
    } catch (e) {
      throw new Error('Could not connect. Check your internet and try again.');
    }
    if (!json.ok) throw new Error(json.error || 'Something went wrong.');
    return json;
  }

  function showExam() {
    $('startForm').hidden = true;
    $('examForm').hidden = false;
    const box = $('questions');
    box.textContent = '';
    exam.questions.forEach((q, i) => {
      const set = document.createElement('fieldset');
      const title = document.createElement('legend');
      title.dir = 'auto';
      title.textContent = (i + 1) + '. ' + q.question;
      set.appendChild(title);
      q.options.forEach((option, j) => {
        const label = document.createElement('label');
        const input = document.createElement('input');
        input.type = 'radio';
        input.name = 'q' + i;
        input.checked = exam.answers[i] === j;
        input.onchange = () => { exam.answers[i] = j; save(); };
        const text = document.createElement('span');
        text.dir = 'auto';
        text.textContent = option;
        label.append(input, text);
        set.appendChild(label);
      });
      box.appendChild(set);
    });
    tick();
    timer = setInterval(tick, 1000);
  }

  function tick() {
    const left = Math.max(0, Math.round((exam.end - Date.now()) / 1000));
    $('time').textContent = Math.floor(left / 60) + ':' + String(left % 60).padStart(2, '0');
    if (left === 0) {
      clearInterval(timer);
      send();
    }
  }

  async function send() {
    if (sending) return;
    sending = true;
    const button = $('examForm').querySelector('button');
    button.disabled = true;
    say('');
    try {
      const data = await api({ action: 'submit', roll: exam.roll, token: exam.token, answers: exam.answers });
      clearInterval(timer);
      try { sessionStorage.removeItem(KEY); } catch (e) {}
      $('examForm').hidden = true;
      $('result').hidden = false;
      $('score').textContent = data.score + ' / ' + data.total;
    } catch (err) {
      say(err.message + ' Press "Submit answers" again. Do not close this page.');
      button.disabled = false;
    }
    sending = false;
  }

  $('startForm').onsubmit = async (event) => {
    event.preventDefault();
    const button = event.target.querySelector('button');
    button.disabled = true;
    say('');
    try {
      const data = await api({ action: 'start', name: $('name').value, roll: $('roll').value });
      exam = {
        token: data.token,
        roll: data.roll,
        questions: data.questions,
        answers: data.questions.map(() => null),
        end: Date.now() + data.seconds * 1000
      };
      save();
      showExam();
    } catch (err) {
      say(err.message);
    }
    button.disabled = false;
  };

  $('examForm').onsubmit = (event) => {
    event.preventDefault();
    const empty = exam.answers.filter((a) => a === null).length;
    if (empty && Date.now() < exam.end && sending === false) {
      const button = event.target.querySelector('button');
      if (button.dataset.sure !== 'yes') {
        button.dataset.sure = 'yes';
        say(empty + ' question(s) have no answer. Press the button again to submit.');
        return;
      }
    }
    send();
  };

  // If the page is reloaded, continue the same exam.
  try { exam = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
  if (exam) showExam();
})();
