// Krishan & Tanisha RSVP. Sends one JSON message to the endpoint below.
// The body goes as text/plain so the browser makes a simple request (no CORS preflight).
(function () {
  var ENDPOINT = window.RSVP_ENDPOINT || '/api/rsvp';
  var MAX_FILES = 6;
  var MAX_BYTES = 8 * 1024 * 1024;

  var form = document.getElementById('rsvp');
  var more = document.getElementById('more');
  var send = document.getElementById('send');
  var error = document.getElementById('error');
  var filesInput = document.getElementById('files');
  var uploadText = document.getElementById('upload-text');
  var uploadSub = document.getElementById('upload-sub');
  var picked = [];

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
      radio.closest('.choice').classList.remove('bad');
      error.hidden = true;
    });
  });
  ['name', 'phone'].forEach(function (id) {
    document.getElementById(id).addEventListener('input', function (e) {
      e.target.classList.remove('bad');
    });
  });

  filesInput.addEventListener('change', function () {
    error.hidden = true;
    var list = Array.prototype.slice.call(filesInput.files);
    if (list.length > MAX_FILES) {
      fail('Please add up to ' + MAX_FILES + ' files at a time.');
      list = list.slice(0, MAX_FILES);
    }
    var tooBig = list.filter(function (f) { return f.size > MAX_BYTES; });
    if (tooBig.length) {
      fail(tooBig[0].name + ' is over 8 MB. Please send a smaller file or a screenshot.');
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

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    error.hidden = true;

    var name = value('name');
    var phone = value('phone');
    var coming = value('coming');
    var digits = phone.replace(/\D/g, '');
    var firstBad = null;

    if (!name) { firstBad = firstBad || form.elements.name; form.elements.name.classList.add('bad'); }
    if (digits.length < 8) { firstBad = firstBad || form.elements.phone; form.elements.phone.classList.add('bad'); }
    if (!coming) {
      var group = form.querySelector('input[name="coming"]').closest('.choice');
      group.classList.add('bad');
      firstBad = firstBad || form.querySelector('input[name="coming"]');
    }
    if (firstBad) {
      fail(!name || digits.length < 8 ? 'Please add your name and WhatsApp number.' : 'Please tell us if you are coming.');
      firstBad.focus();
      return;
    }

    var yes = coming === 'yes';
    var payload = {
      name: name,
      phone: phone,
      coming: coming,
      guests: yes ? value('guests') : '',
      arrive: yes ? value('arrive') : '',
      leave: yes ? value('leave') : '',
      pickup: yes ? value('pickup') : '',
      bring: yes ? value('bring') : '',
      files: []
    };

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
        document.getElementById('done-text').textContent = yes
          ? 'See you in Tiruvannamalai, ' + first + '.'
          : 'We will miss you, ' + first + '.';
        form.hidden = true;
        var done = document.getElementById('done');
        done.hidden = false;
        done.focus();
        done.scrollIntoView({ block: 'center' });
      })
      .catch(function () {
        send.disabled = false;
        send.textContent = 'Send RSVP';
        fail('That did not go through. Please check your connection and try again.');
      });
  });
})();
