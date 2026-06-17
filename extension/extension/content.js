// content.js

let autoValidate = false;
let useOllama = false;
let ollamaModel = "qwen2.5:3b";
let activeSettingsBtn = null;

function updateButtonStatus(button, status) {
  button.textContent = status;
}

function validateMessage(text, button, isAuto = false) {
  button.className = "deepseek-validator-btn validating";
  button.removeAttribute("title");
  updateButtonStatus(button, "Searching...");
  
  const progressInterval = setInterval(() => {
    if (button.textContent === "Searching...") updateButtonStatus(button, "Scraping...");
    else if (button.textContent === "Scraping...") updateButtonStatus(button, "Judging...");
  }, 2500);

  fetch("http://localhost:8000/validate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ 
      text: text,
      use_ollama: useOllama || isAuto,
      model_name: ollamaModel
    })
  })
    .then(response => response.json())
    .then(data => {
      clearInterval(progressInterval);
      const status = data.status.toLowerCase();
      if (status === "valid") {
        button.textContent = "✓ Accurate";
        button.className = "deepseek-validator-btn valid";
      } else if (status === "hallucinated") {
        button.textContent = "✗ Hallucinated";
        button.className = "deepseek-validator-btn hallucinated";
      } else if (status === "mixed") {
        button.textContent = "~ Mixed";
        button.className = "deepseek-validator-btn mixed";
      } else {
        button.textContent = "? Unknown";
        button.className = "deepseek-validator-btn error";
      }
      button.setAttribute("title", data.reason || "No reason provided.");
    })
    .catch(error => {
      clearInterval(progressInterval);
      console.error("Validation Error:", error);
      button.textContent = "! Error";
      button.className = "deepseek-validator-btn error";
      button.setAttribute("title", "Check backend or Ollama status.");
    });
}

function toggleSettings(btn, wrapper) {
  const panel = document.getElementById('ai-validator-settings');
  if (activeSettingsBtn === btn) {
    panel.classList.remove('show');
    activeSettingsBtn = null;
  } else {
    wrapper.appendChild(panel);
    panel.classList.add('show');
    activeSettingsBtn = btn;
  }
}

function createSettingsUI() {
  if (document.getElementById('ai-validator-settings')) return;
  const settings = document.createElement('div');
  settings.id = 'ai-validator-settings';
  settings.innerHTML = `
    <div style="font-weight:bold; margin-bottom:10px;">Detector Settings</div>
    <div class="settings-row">
      <span>Auto-Validate (Local)</span>
      <label class="toggle-switch">
        <input type="checkbox" id="auto-validate-toggle">
        <span class="slider"></span>
      </label>
    </div>
    <div class="settings-row">
      <span>Use Ollama for manual</span>
      <label class="toggle-switch">
        <input type="checkbox" id="use-ollama-toggle">
        <span class="slider"></span>
      </label>
    </div>
    <div style="margin-top:5px;">
      <input type="text" id="ollama-model-input" value="${ollamaModel}" style="width:100%; font-size:10px;" placeholder="Model (qwen2.5:3b)">
    </div>
  `;
  document.body.appendChild(settings);

  document.getElementById('auto-validate-toggle').addEventListener('change', (e) => {
    autoValidate = e.target.checked;
  });
  document.getElementById('use-ollama-toggle').addEventListener('change', (e) => {
    useOllama = e.target.checked;
  });
  document.getElementById('ollama-model-input').addEventListener('input', (e) => {
    ollamaModel = e.target.value;
  });
  
  // Close when clicking outside
  document.addEventListener('click', (e) => {
    if (activeSettingsBtn && !activeSettingsBtn.contains(e.target) && !settings.contains(e.target)) {
      settings.classList.remove('show');
      activeSettingsBtn = null;
    }
  });
}

function injectValidatorButtons() {
  const platforms = [
    {
      name: 'DeepSeek',
      containerSelector: 'div[class*="message"]',
      contentSelector: '.ds-markdown',
      isAI: (el) => el.querySelector('.ds-markdown') !== null
    },
    {
      name: 'ChatGPT',
      containerSelector: 'div[data-message-author-role="assistant"]',
      contentSelector: '.markdown.prose',
      isAI: () => true
    },
    {
      name: 'Gemini',
      containerSelector: '.model-response, .conversation-turn-model-response, [data-side="left"]',
      contentSelector: 'message-content',
      isAI: (el) => true
    }
  ];

  platforms.forEach(platform => {
    const containers = document.querySelectorAll(platform.containerSelector);
    containers.forEach(container => {
      if (container.hasAttribute('data-validator-processed')) return;
      if (!platform.isAI(container)) return;

      const contentBlock = container.querySelector(platform.contentSelector);
      if (!contentBlock) return;

      container.setAttribute('data-validator-processed', 'true');

      let actionBar = container.querySelector('div[class*="toolbar"], div[class*="actions"], .ds-message-actions, .group\\/action-buttons');
      if (!actionBar) {
          const divs = Array.from(container.querySelectorAll('div'));
          actionBar = divs.find(div => {
             const styles = window.getComputedStyle(div);
             return styles.display === 'flex' && div.querySelectorAll('button, svg').length > 1;
          });
      }

      // Create wrapper for button and gear
      const wrapper = document.createElement('div');
      wrapper.className = 'validator-btn-wrapper';
      wrapper.style.display = 'inline-flex';
      wrapper.style.alignItems = 'center';

      const btn = document.createElement('div');
      btn.className = 'deepseek-validator-btn';
      btn.textContent = 'Verify claims';
      
      const gear = document.createElement('div');
      gear.className = 'validator-settings-toggle';
      gear.innerHTML = '⚙️';
      gear.title = 'Detector Settings';
      
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        validateMessage(contentBlock.innerText || contentBlock.textContent, btn);
      });
      
      gear.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleSettings(gear, wrapper);
      });
      
      wrapper.appendChild(btn);
      wrapper.appendChild(gear);
      
      if (actionBar) actionBar.prepend(wrapper);
      else contentBlock.insertAdjacentElement('afterend', wrapper);

      if (autoValidate) {
        setTimeout(() => validateMessage(contentBlock.innerText || contentBlock.textContent, btn, true), 1000);
      }
    });
  });
}

const observer = new MutationObserver((mutations) => {
  let shouldInject = false;
  for (const mutation of mutations) {
    if (mutation.addedNodes.length > 0) {
      shouldInject = true;
      break;
    }
  }
  if (shouldInject) setTimeout(injectValidatorButtons, 500);
});

observer.observe(document.body, { childList: true, subtree: true });
setTimeout(() => {
  createSettingsUI();
  injectValidatorButtons();
}, 1500);
