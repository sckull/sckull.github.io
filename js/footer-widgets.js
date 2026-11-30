// Guess the Vulnerability - multi-question footer quiz
(function(){
  const body = document.getElementById('gtvBody');
  const progressEl = document.getElementById('gtvProgress');
  if(!body) return;

  const bank = [
    {
      code: `query = "SELECT * FROM users\n  WHERE id = '" + input + "'"`,
      options: ["SQL Injection", "Buffer Overflow", "Race Condition"],
      correct: 0,
      explain: "Unsanitized input concatenated directly into a query string."
    },
    {
      code: `el.innerHTML = "Welcome, " + userName;`,
      options: ["XXE", "Stored XSS", "CSRF"],
      correct: 1,
      explain: "Untrusted input rendered as HTML without escaping."
    },
    {
      code: `open(BASE_DIR + request.args.get('file'))`,
      options: ["Path Traversal", "SSRF", "Command Injection"],
      correct: 0,
      explain: "No sanitization of '../' sequences in the filename parameter."
    },
    {
      code: `requests.get(request.form['url'])`,
      options: ["Open Redirect", "SSRF", "Insecure Deserialization"],
      correct: 1,
      explain: "The server fetches a URL fully controlled by the client - can reach internal services."
    },
    {
      code: `pickle.loads(request.cookies.get('session'))`,
      options: ["Insecure Deserialization", "IDOR", "XXE"],
      correct: 0,
      explain: "Deserializing untrusted data can lead to arbitrary code execution."
    },
    {
      code: `GET /api/invoice?id=1042\nGET /api/invoice?id=1043`,
      options: ["Mass Assignment", "IDOR", "Clickjacking"],
      correct: 1,
      explain: "Sequential IDs with no ownership check - any user can access any invoice."
    },
    {
      code: `os.system("ping -c 1 " + host)`,
      options: ["Command Injection", "SSRF", "Path Traversal"],
      correct: 0,
      explain: "Unsanitized input passed straight into a shell command."
    },
    {
      code: `render_template_string("Hello " + request.args.get('name'))`,
      options: ["SSTI", "Stored XSS", "CSRF"],
      correct: 0,
      explain: "User input rendered as a template string, not just as data - can reach the template engine's own code execution."
    },
    {
      code: `<form action="/transfer" method="POST">\n  <!-- no anti-CSRF token -->`,
      options: ["CSRF", "Clickjacking", "Open Redirect"],
      correct: 0,
      explain: "A state-changing request with no per-session token - any site can submit it on the victim's behalf."
    },
    {
      code: `# response headers missing:\n# X-Frame-Options / frame-ancestors`,
      options: ["Clickjacking", "CSRF", "Stored XSS"],
      correct: 0,
      explain: "No framing protection - the page can be embedded in an invisible iframe and clicked through."
    },
    {
      code: `if balance >= amount:\n    sleep(0.1)\n    balance -= amount`,
      options: ["Race Condition", "Integer Overflow", "Deadlock"],
      correct: 0,
      explain: "A check-then-act gap lets two concurrent requests both pass the balance check before either deducts."
    },
    {
      code: `etree.parse(request.data, resolve_entities=True)`,
      options: ["XXE", "Insecure Deserialization", "SSRF"],
      correct: 0,
      explain: "External entity resolution is enabled on untrusted XML input."
    },
    {
      code: `char buf[16];\nstrcpy(buf, user_input);`,
      options: ["Buffer Overflow", "Use-After-Free", "Integer Overflow"],
      correct: 0,
      explain: "strcpy doesn't bound-check - input longer than 16 bytes overwrites adjacent memory."
    },
    {
      code: `DB_PASSWORD = "admin123"  # committed to the repo`,
      options: ["Hardcoded Credentials", "Insecure Deserialization", "Broken Access Control"],
      correct: 0,
      explain: "A secret baked into source code is exposed to anyone with repo access."
    },
    {
      code: `jwt.decode(token, verify=False)`,
      options: ["Broken Authentication", "IDOR", "CSRF"],
      correct: 0,
      explain: "Signature verification is disabled - a forged token with any claims is accepted as valid."
    },
    {
      code: `db.users.find({user: body.user, pass: body.pass})`,
      options: ["NoSQL Injection", "SQL Injection", "Mass Assignment"],
      correct: 0,
      explain: "An operator like {\"$gt\": \"\"} passed as the password bypasses the check entirely."
    },
    {
      code: `merge(config, JSON.parse(userInput))  // recursive, no key filtering`,
      options: ["Prototype Pollution", "Mass Assignment", "Insecure Deserialization"],
      correct: 0,
      explain: "A recursive merge with no key filtering lets '__proto__' in the input pollute Object.prototype for every user."
    },
    {
      code: `res.setHeader('Access-Control-Allow-Origin', req.headers.origin)\nres.setHeader('Access-Control-Allow-Credentials', 'true')`,
      options: ["Insecure CORS", "CSRF", "Clickjacking"],
      correct: 0,
      explain: "Reflecting any Origin back with credentials allowed lets any site read authenticated responses on the victim's behalf."
    },
    {
      code: `reset_link = "https://" + request.headers['Host'] + "/reset?token=" + token`,
      options: ["Host Header Injection", "Open Redirect", "SSRF"],
      correct: 0,
      explain: "The link is built from an attacker-controlled Host header - a forged value sends the reset token to the attacker's domain."
    },
    {
      code: `header = { "alg": "none", "typ": "JWT" }`,
      options: ["Broken Authentication", "Insecure Deserialization", "CSRF"],
      correct: 0,
      explain: "Some libraries accept 'none' as a valid signature algorithm, letting an attacker forge tokens with no signature at all."
    },
    {
      code: `re.match(r'^(a+)+$', user_input)`,
      options: ["ReDoS", "Buffer Overflow", "Race Condition"],
      correct: 0,
      explain: "Nested quantifiers cause catastrophic backtracking - a crafted string can hang the server for minutes on one request."
    },
    {
      code: `file.save(UPLOAD_DIR + file.filename)  # no extension check`,
      options: ["Unrestricted File Upload", "Path Traversal", "CSRF"],
      correct: 0,
      explain: "No check on file type or extension - uploading a .php file into a web-served directory gives remote code execution."
    },
    {
      code: `total = price * quantity  // quantity comes straight from the client`,
      options: ["Business Logic Flaw", "Integer Overflow", "Mass Assignment"],
      correct: 0,
      explain: "A negative quantity flips the sign of the total - client-supplied pricing math with no server-side bounds check."
    },
    {
      code: `filter = "(&(uid=" + username + ")(pwd=" + password + "))"`,
      options: ["LDAP Injection", "SQL Injection", "Command Injection"],
      correct: 0,
      explain: "Unescaped input built into an LDAP filter lets a value like '*)(uid=*))(|(uid=*' bypass the query's intended logic."
    },
    {
      code: `logger.info("Login failed for user: " + username)`,
      options: ["Log Injection", "Stored XSS", "Command Injection"],
      correct: 0,
      explain: "Unsanitized input written straight into logs lets an attacker forge log entries or break log parsers with embedded newlines."
    },
    {
      code: `if (user.passwordHash == $_POST['hash']) { login(); }  // PHP: "0e12345" == "0e54321"`,
      options: ["Type Juggling", "SQL Injection", "Broken Authentication"],
      correct: 0,
      explain: "PHP's loose '==' treats numeric-looking hash strings as numbers - two different hashes starting with '0e' compare equal."
    }
  ];

  function shuffled(arr){
    const a = arr.slice();
    for(let i = a.length - 1; i > 0; i--){
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  const ROUND_SIZE = 6;
  function newRound(){
    return shuffled(bank).slice(0, ROUND_SIZE);
  }

  let questions = newRound();
  let current = 0;
  let score = 0;

  // @keyframes animations don't restart just because a container's children changed (only
  // the container's own class list re-triggers them) - toggling this off then back on, with
  // a forced reflow between, replays the fade each time render()/renderDone() swaps in fresh
  // question/score markup via innerHTML.
  function replayFade(){
    body.classList.remove('gtv-fade');
    void body.offsetWidth;
    body.classList.add('gtv-fade');
  }

  function renderDone(){
    progressEl.textContent = `${questions.length}/${questions.length}`;
    body.innerHTML = `
      <div class="gtv-done">
        <div class="gtv-done-score">Score: <strong>${score}/${questions.length}</strong></div>
        <div class="gtv-done-verdict">${score === questions.length ? "Clean sweep." : "Try again?"}</div>
        <button class="gtv-opt gtv-replay" id="gtvReplay">Play again</button>
      </div>
    `;
    replayFade();
    body.querySelector('#gtvReplay').addEventListener('click', () => {
      questions = newRound();
      current = 0;
      score = 0;
      render();
    });
  }

  function render(){
    const q = questions[current];
    progressEl.textContent = `${current+1}/${questions.length}`;
    // Skeleton only - no interpolated values here. q.code and q.explain are set via
    // textContent below, never innerHTML: several bank entries' code samples are literal
    // HTML/JS snippets (e.g. the CSRF question's <form> tag) that must always render as
    // inert text, never get parsed as live markup - innerHTML previously let the CSRF
    // question's <form> tag open a real (invisible) element that swallowed the rest of
    // this card's markup, which is why that question silently failed to display.
    body.innerHTML = `
      <pre class="gtv-code"></pre>
      <div class="gtv-opts"></div>
      <div class="gtv-feedback"></div>
    `;
    body.querySelector('.gtv-code').textContent = q.code;
    replayFade();
    const optsWrap = body.querySelector('.gtv-opts');
    q.options.forEach((opt, i) => {
      const btn = document.createElement('button');
      btn.textContent = opt;
      btn.className = 'gtv-opt';
      btn.addEventListener('click', () => {
        optsWrap.querySelectorAll('.gtv-opt').forEach(b => b.disabled = true);
        const fb = body.querySelector('.gtv-feedback');
        fb.textContent = '';
        const verdict = document.createElement('span');
        if(i === q.correct){
          btn.classList.add('gtv-correct');
          verdict.className = 'gtv-hi';
          verdict.textContent = 'Correct.';
          score += 1;
        } else {
          btn.classList.add('gtv-wrong');
          optsWrap.children[q.correct].classList.add('gtv-correct');
          verdict.className = 'gtv-bad';
          verdict.textContent = 'Not quite.';
        }
        fb.appendChild(verdict);
        fb.appendChild(document.createTextNode(' ' + q.explain));
        setTimeout(() => {
          if(current + 1 >= questions.length){
            renderDone();
          } else {
            current += 1;
            render();
          }
        }, 2600);
      });
      optsWrap.appendChild(btn);
    });
  }

  render();
})();
