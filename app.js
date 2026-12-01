// Krishan & Tanisha RSVP. Sends one JSON message to the endpoint set in config.js.
// The body goes as text/plain so the browser makes a simple request (no CORS preflight).
(function () {
  var ENDPOINT = window.RSVP_ENDPOINT || '/api/rsvp';

  var form = document.getElementById('rsvp');
  var more = document.getElementById('more');
  var send = document.getElementById('send');
  var error = document.getElementById('error');
  var choice = document.getElementById('coming');
  var busy = false;

  function value(name) {
    var el = form.elements[name];
    return el && el.value ? String(el.value).trim() : '';
  }
  // The line at the foot of the form, only for a send that did not go through.
  function fail(message) {
    error.textContent = message;
    error.hidden = false;
  }
  // The short line under one field. An empty message clears it.
  function mark(id, message) {
    var line = document.getElementById(id + '-err');
    line.textContent = message;
    line.hidden = !message;
    var el = id === 'coming' ? choice : document.getElementById(id);
    el.classList.toggle('bad', !!message);
    return !message;
  }

  // A date is fine when it is empty, or a full date inside the month the picker offers.
  function dateOk(el) {
    var v = el.validity;
    return !(v.badInput || v.rangeUnderflow || v.rangeOverflow);
  }
  var rules = {
    name: function () {
      return /[^\d\s.,'’\-_+()\/]/.test(value('name')) ? '' : 'Please enter your name.';
    },
    phone: function () {
      var phone = value('phone');
      var digits = phone.replace(/\D/g, '');
      var ok = /^[\s(]*\+?[\d\s\-().]+$/.test(phone) && digits.length >= 8 && digits.length <= 15;
      return ok ? '' : 'Please enter a valid mobile number.';
    },
    coming: function () {
      return value('coming') ? '' : 'Please choose one.';
    },
    arrive: function () {
      return dateOk(form.elements.arrive) ? '' : 'Pick a date in March 2027.';
    },
    leave: function () {
      var arrive = form.elements.arrive;
      var leave = form.elements.leave;
      if (!dateOk(leave)) return 'Pick a date in March 2027.';
      if (dateOk(arrive) && arrive.value && leave.value && leave.value < arrive.value) return 'Leaving is before arriving.';
      return '';
    },
    wishes: function () {
      return value('wishes') ? '' : 'Please write a few words.';
    }
  };
  // Checks the given fields, shows a line under each one that is wrong, and returns the first wrong one.
  function check(ids) {
    var first = null;
    ids.forEach(function (id) {
      if (!mark(id, rules[id]()) && !first) first = id;
    });
    return first;
  }

  form.querySelectorAll('input[name="coming"]').forEach(function (radio) {
    radio.addEventListener('change', function () {
      more.hidden = value('coming') !== 'yes';
      mark('coming', '');
      error.hidden = true;
      check(['name', 'phone']);
    });
  });
  ['name', 'phone', 'wishes', 'arrive', 'leave'].forEach(function (id) {
    var el = document.getElementById(id);
    el.addEventListener('input', function () {
      mark(id, '');
      if (id === 'arrive') mark('leave', '');
    });
  });
  // A name or number that is filled in but wrong is flagged as soon as the guest leaves the field.
  ['name', 'phone'].forEach(function (id) {
    document.getElementById(id).addEventListener('blur', function () {
      if (value(id)) check([id]);
    });
  });
  ['arrive', 'leave'].forEach(function (id) {
    document.getElementById(id).addEventListener('change', function () {
      check(['arrive', 'leave']);
    });
  });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    error.hidden = true;

    var ids = ['name', 'phone', 'coming'];
    if (value('coming') === 'yes') ids = ids.concat(['arrive', 'leave', 'wishes']);
    var wrong = check(ids);
    if (wrong) {
      var el = wrong === 'coming' ? form.querySelector('input[name="coming"]') : document.getElementById(wrong);
      el.focus({ preventScroll: true });
      (wrong === 'coming' ? choice : el).closest('.field').scrollIntoView({ block: 'center' });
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

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    })
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (out) {
        if (!out || !out.ok) throw new Error((out && out.error) || 'not saved');
        document.getElementById('done-script').textContent = yes ? 'Thank you' : 'We will miss you';
        var text = document.getElementById('done-text');
        if (yes) {
          var heart = document.createElement('span');
          heart.className = 'heart';
          heart.textContent = '\u2665\uFE0E';
          text.textContent = 'See you in Tiru ';
          text.appendChild(heart);
        } else {
          text.textContent = 'We will carry your blessings with us. Our home in Tiru is always open to you.';
        }
        document.getElementById('done-sign').hidden = !yes;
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
