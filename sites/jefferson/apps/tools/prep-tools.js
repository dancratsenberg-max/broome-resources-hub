/* prep-tools.js (Dec 30 2026): prep checklist tools that save nothing. What you type stays in this open tab and is gone when it closes.
   No browser storage, no cookies, nothing sent anywhere. */
(function(){'use strict';
function setPrepStatus(message) {
  var el = document.getElementById('status');
  if (el) el.textContent = message || '';
}

function buildPrepChecklistTool(root, config) {
  if (!root) return;

  var state = {
    choices: {},
    fields: {},
    checked: {}
  };

  var container = document.createElement('div');
  container.className = 'grid';

  if (config.intro) {
    var intro = document.createElement('p');
    intro.className = 'muted';
    intro.textContent = config.intro;
    container.appendChild(intro);
  }

  var summaryEl = document.createElement('pre');
  summaryEl.className = 'pre';
  summaryEl.setAttribute('aria-label', config.summaryTitle || 'Prep summary');

  function formatSummary() {
    var lines = [];
    lines.push(config.title || 'Appointment prep sheet');
    lines.push('Shelf: ' + (config.shelf || ''));
    lines.push('');

    (config.sections || []).forEach(function (sec) {
      var sectionLines = [];

      if (sec.type === 'choices') {
        var picked = (sec.options || []).filter(function (opt) {
          return Boolean(state.choices[sec.id + ':' + opt]);
        });
        if (picked.length) {
          sectionLines.push('- ' + picked.join(', '));
        }
      } else if (sec.type === 'fields') {
        (sec.fields || []).forEach(function (f) {
          var val = (state.fields[f.id] || '').trim();
          if (val) {
            sectionLines.push('- ' + f.label + ': ' + val);
          }
        });
      } else if (sec.type === 'checklist') {
        (sec.items || []).forEach(function (item) {
          var mark = state.checked[sec.id + ':' + item] ? '[x]' : '[ ]';
          sectionLines.push(mark + ' ' + item);
        });
      }

      if (sectionLines.length) {
        lines.push(sec.heading);
        sectionLines.forEach(function (l) {
          lines.push(l);
        });
        lines.push('');
      }
    });

    lines.push('This summary stays in this open tab only. Refreshing or closing clears it.');
    return lines.join('\n');
  }

  function refreshSummary() {
    summaryEl.textContent = formatSummary();
  }

  var inputs = [];

  (config.sections || []).forEach(function (sec) {
    var panel = document.createElement('section');
    panel.className = 'panel';

    var h2 = document.createElement('h2');
    h2.textContent = sec.heading;
    panel.appendChild(h2);

    if (sec.help) {
      var help = document.createElement('p');
      help.className = 'muted';
      help.textContent = sec.help;
      panel.appendChild(help);
    }

    if (sec.type === 'choices') {
      var row = document.createElement('div');
      row.className = 'row';

      (sec.options || []).forEach(function (opt) {
        var key = sec.id + ':' + opt;
        var label = document.createElement('label');
        label.className = 'choice';

        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.name = sec.id;
        cb.value = opt;
        cb.addEventListener('change', function () {
          state.choices[key] = cb.checked;
          refreshSummary();
          setPrepStatus('');
        });

        var span = document.createElement('span');
        span.textContent = ' ' + opt;

        label.appendChild(cb);
        label.appendChild(span);
        row.appendChild(label);
        inputs.push(cb);
      });

      panel.appendChild(row);
    } else if (sec.type === 'fields') {
      var fieldGrid = document.createElement('div');
      fieldGrid.className = 'grid';

      (sec.fields || []).forEach(function (f) {
        var wrap = document.createElement('div');

        var label = document.createElement('label');
        label.setAttribute('for', f.id);
        label.textContent = f.label;
        wrap.appendChild(label);

        var control;
        if (f.multiline) {
          control = document.createElement('textarea');
          control.rows = f.rows || 2;
        } else {
          control = document.createElement('input');
          control.type = f.inputType || 'text';
        }
        control.id = f.id;
        control.name = f.id;
        if (f.placeholder) control.placeholder = f.placeholder;
        control.style.width = '100%';
        control.style.boxSizing = 'border-box';

        control.addEventListener('input', function () {
          state.fields[f.id] = control.value;
          refreshSummary();
          setPrepStatus('');
        });

        wrap.appendChild(control);
        fieldGrid.appendChild(wrap);
        inputs.push(control);
      });

      panel.appendChild(fieldGrid);
    } else if (sec.type === 'checklist') {
      var listGrid = document.createElement('div');
      listGrid.className = 'grid';

      (sec.items || []).forEach(function (item) {
        var key = sec.id + ':' + item;
        var label = document.createElement('label');
        label.className = 'choice';

        var cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.name = sec.id;
        cb.value = item;
        cb.addEventListener('change', function () {
          state.checked[key] = cb.checked;
          refreshSummary();
          setPrepStatus('');
        });

        var span = document.createElement('span');
        span.textContent = ' ' + item;

        label.appendChild(cb);
        label.appendChild(span);
        listGrid.appendChild(label);
        inputs.push(cb);
      });

      panel.appendChild(listGrid);
    }

    container.appendChild(panel);
  });

  var summaryPanel = document.createElement('section');
  summaryPanel.className = 'panel';

  var summaryHeading = document.createElement('h2');
  summaryHeading.textContent = config.summaryTitle || 'Your prep sheet';
  summaryPanel.appendChild(summaryHeading);

  var summaryNote = document.createElement('p');
  summaryNote.className = 'muted noprint';
  summaryNote.textContent = 'Copy, print, or read from this sheet during your call or visit.';
  summaryPanel.appendChild(summaryNote);

  var scrollBox = document.createElement('div');
  scrollBox.className = 'scroll';
  scrollBox.appendChild(summaryEl);
  summaryPanel.appendChild(scrollBox);

  var actions = document.createElement('div');
  actions.className = 'row noprint';

  var copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.textContent = 'Copy summary';
  copyBtn.addEventListener('click', function () {
    var text = formatSummary();
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () {
        setPrepStatus('Summary copied to clipboard.');
      }).catch(function () {
        setPrepStatus('Could not copy automatically. Select the summary text to copy.');
      });
    } else {
      setPrepStatus('Select the summary text above to copy it.');
    }
  });

  var printBtn = document.createElement('button');
  printBtn.type = 'button';
  printBtn.textContent = 'Print sheet';
  printBtn.addEventListener('click', function () {
    window.print();
  });

  var clearBtn = document.createElement('button');
  clearBtn.type = 'button';
  clearBtn.textContent = 'Clear this tab';
  clearBtn.addEventListener('click', function () {
    state.choices = {};
    state.fields = {};
    state.checked = {};
    inputs.forEach(function (el) {
      if (el.type === 'checkbox') {
        el.checked = false;
      } else {
        el.value = '';
      }
    });
    refreshSummary();
    setPrepStatus('Cleared. Nothing is stored on this device.');
  });

  actions.appendChild(copyBtn);
  actions.appendChild(printBtn);
  actions.appendChild(clearBtn);
  summaryPanel.appendChild(actions);

  var printOnlyNote = document.createElement('p');
  printOnlyNote.className = 'printonly muted';
  printOnlyNote.textContent = 'Printed from the Resource Hub prep tool. No answers are saved online or on this device.';
  summaryPanel.appendChild(printOnlyNote);

  container.appendChild(summaryPanel);

  root.innerHTML = '';
  root.appendChild(container);
  refreshSummary();
}

function mentalHealthIntakePrep(root) {
  buildPrepChecklistTool(root, {
    title: 'Mental health intake prep',
    shelf: 'mental-health',
    intro: 'Organize what you want to share before an intake call or first visit. Share only what you feel ready to share.',
    summaryTitle: 'Your intake summary',
    sections: [
      {
        id: 'mh_kind',
        type: 'choices',
        heading: 'What kind of support are you looking for?',
        help: 'Check any that fit.',
        options: [
          'Talk therapy / counseling',
          'Medicine check / psychiatry',
          'Support group',
          'Peer support',
          'Not sure yet'
        ]
      },
      {
        id: 'mh_focus',
        type: 'fields',
        heading: 'Intake focus & visit preference',
        fields: [
          {
            id: 'mh_reason',
            label: 'Main thing you want help with right now',
            multiline: true,
            rows: 3,
            placeholder: 'Sleep, stress, grief, mood, anxiety, or just feeling stuck...'
          },
          {
            id: 'mh_preference',
            label: 'Visit preference',
            placeholder: 'In person, phone, video, evenings, or interpreter needed'
          },
          {
            id: 'mh_provider_pref',
            label: 'Anything that helps you feel comfortable',
            placeholder: 'Optional — quiet waiting room, same-gender provider, pacing, etc.'
          }
        ]
      },
      {
        id: 'mh_questions',
        type: 'fields',
        heading: '3 questions to ask at intake',
        fields: [
          {
            id: 'mh_q1',
            label: 'Question 1',
            placeholder: 'What will the first visit be like?'
          },
          {
            id: 'mh_q2',
            label: 'Question 2',
            placeholder: 'How soon could I be seen after intake?'
          },
          {
            id: 'mh_q3',
            label: 'Question 3',
            placeholder: 'What does this cost with or without insurance?'
          }
        ]
      },
      {
        id: 'mh_meds',
        type: 'fields',
        heading: 'Optional: current medicines or past care',
        help: 'Skip anything you do not want to write down.',
        fields: [
          {
            id: 'mh_meds_list',
            label: 'Current medicines or doses (optional)',
            multiline: true,
            rows: 2,
            placeholder: 'Names, bottles, or pharmacy name'
          },
          {
            id: 'mh_past_care',
            label: 'What helped or did not help before (optional)',
            multiline: true,
            rows: 2,
            placeholder: 'Past counselors, groups, or strategies that worked well'
          }
        ]
      },
      {
        id: 'mh_bring',
        type: 'checklist',
        heading: 'Bring checklist',
        items: [
          'Photo ID (if you have one — ask if not)',
          'Insurance or Medicaid card (if you have one)',
          'List of current medicines or pill bottles',
          'Preferred phone number or safe way to reach you',
          'Emergency contact name and number (if you want one on file)',
          'Any referral form or hospital discharge paper'
        ]
      }
    ]
  });
}
var TOOLS={'mental-health-intake-prep':mentalHealthIntakePrep};
function boot(){var k=document.body.getAttribute('data-tool'),f=TOOLS[k],root=document.getElementById('app');if(f&&root)f(root)}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot);else boot();
})();
