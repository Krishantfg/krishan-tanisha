// Krishan & Tanisha RSVP. Sends one JSON message to the endpoint set in config.js.
// The body goes as text/plain so the browser makes a simple request (no CORS preflight).
(function () {
  var ENDPOINT = window.RSVP_ENDPOINT || '/api/rsvp';
  var MAX_FILES = 6;
  var MAX_BYTES = 8 * 1024 * 1024;

  var form = document.getElementById('rsvp');
  var more = document.getElementById('more');
  var send = document.getElementById('send');
  var error = document.getElementById('error');
  var choice = document.getElementById('coming');
  var filesInput = document.getElementById('files');
  var uploadText = document.getElementById('upload-text');
  var uploadSub = document.getElementById('upload-sub');
  var picked = [];
  var busy = false;

  function value(name) {
    var el = form.elements[name];
    return el && el.value ? String(el.value).trim() : '';
  }
  function fail(message) {
    error.textContent = message;
    error.hidden = false;
  }

  form.querySelectorAll('input[name="coming"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      more.hidden = value('coming') !== 'yes';
      choice.classList.remove('bad');
      error.hidden = true;
    });
  });
  ['name', 'phone', 'wishes', 'arrive', 'leave'].forEach(function (id) {
    document.getElementById(id).addEventListener('input', function (e) {
      e.target.classList.remove('bad');
    });
  });

  filesInput.addEventListener('change', function () {
    error.hidden = true;
    var list = Array.prototype.slice.call(filesInput.files);
    var problem = '';
    if (list.length > MAX_FILES) {
      problem = 'Please add up to ' + MAX_FILES + ' files.';
      list = list.slice(0, MAX_FILES);
    }
    var tooBig = list.filter(function (f) { return f.size > MAX_BYTES; });
    if (tooBig.length) {
      problem = tooBig[0].name + ' is over 8 MB. Please add a smaller file or a screenshot.';
      list = list.filter(function (f) { return f.size <= MAX_BYTES; });
    }
    picked = list;
    if (picked.length) {
      uploadText.textContent = picked.map(function (f) { return f.name; }).join(', ');
      uploadSub.textContent = 'Tap to change';
    } else {
      uploadText.textContent = 'Add tickets';
      uploadSub.textContent = 'PDF or photo';
    }
    if (problem) fail(problem);
  });

  function readFile(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var result = String(reader.result);
        resolve({ name: file.name, type: file.type || 'application/octet-stream', data: result.slice(result.indexOf(',') + 1) });
      };
      reader.onerror = function () { reject(reader.error); };
      reader.readAsDataURL(file);
    });
  }

  // A date is fine when it is empty, or a full date inside the month the picker offers.
  function dateOk(el) {
    var v = el.validity;
    return !(v.badInput || v.rangeUnderflow || v.rangeOverflow);
  }

  function check() {
    var name = value('name');
    var phone = value('phone');
    var digits = phone.replace(/\D/g, '');
    var coming = value('coming');
    var nameOk = /[^\d\s.,'’\-_+()\/]/.test(name);
    var phoneOk = /^[\s(]*\+?[\d\s\-().]+$/.test(phone) && digits.length >= 8 && digits.length <= 15;
    form.elements.name.classList.toggle('bad', !nameOk);
    form.elements.phone.classList.toggle('bad', !phoneOk);
    choice.classList.toggle('bad', !coming);
    if (!nameOk) return { message: 'Please add your name.', el: form.elements.name };
    if (!phone) return { message: 'Please add your WhatsApp number.', el: form.elements.phone };
    if (!phoneOk) return { message: 'Please check your WhatsApp number.', el: form.elements.phone };
    if (!coming) return { message: 'Please tell us if you are coming.', el: form.querySelector('input[name="coming"]') };
    if (coming === 'yes') {
      var arrive = form.elements.arrive;
      var leave = form.elements.leave;
      var arriveOk = dateOk(arrive);
      var leaveOk = dateOk(leave);
      var orderOk = !(arrive.value && leave.value && leave.value < arrive.value);
      arrive.classList.toggle('bad', !arriveOk);
      leave.classList.toggle('bad', !leaveOk || (arriveOk && !orderOk));
      if (!arriveOk) return { message: 'Please pick an arriving date in March 2027.', el: arrive };
      if (!leaveOk) return { message: 'Please pick a leaving date in March 2027.', el: leave };
      if (!orderOk) return { message: 'Your leaving date is before your arriving date.', el: leave };
      var wishes = value('wishes');
      form.elements.wishes.classList.toggle('bad', !wishes);
      if (!wishes) return { message: 'Please leave us your wishes.', el: form.elements.wishes };
    }
    return null;
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    error.hidden = true;

    var problem = check();
    if (problem) {
      fail(problem.message);
      problem.el.focus();
      return;
    }

    var name = value('name');
    var yes = value('coming') === 'yes';
    var payload = {
      name: name,
      phone: value('phone'),
      coming: yes ? 'yes' : 'no',
      guests: yes ? value('guests') : '',
      arrive: yes ? value('arrive') : '',
      leave: yes ? value('leave') : '',
      wishes: yes ? value('wishes') : '',
      gift: yes ? value('gift') : '',
      files: []
    };

    busy = true;
    send.disabled = true;
    send.textContent = 'Sending';

    Promise.all(yes ? picked.map(readFile) : [])
      .then(function (files) {
        payload.files = files;
        return fetch(ENDPOINT, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify(payload)
        });
      })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (out) {
        if (!out || !out.ok) throw new Error((out && out.error) || 'not saved');
        var first = name.split(/\s+/)[0];
        document.getElementById('done-script').textContent = yes ? 'Thank you' : 'We will miss you';
        document.getElementById('done-text').textContent = yes
          ? 'See you in Tiru, ' + first + '.'
          : 'We will carry your blessings with us. Our home in Tiru is always open to you.';
        form.hidden = true;
        var done = document.getElementById('done');
        done.hidden = false;
        done.focus({ preventScroll: true });
        done.scrollIntoView({ block: 'center' });
      })
      .catch(function () {
        busy = false;
        send.disabled = false;
        send.textContent = 'Send RSVP';
        fail('That did not go through. Please check your connection and try again.');
      });
  });
})();
