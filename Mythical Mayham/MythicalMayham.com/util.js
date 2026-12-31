//util.js
function getAvailSize() {
	var myWidth = 0, myHeight = 0;
	if (typeof (window.innerWidth) == 'number') {
		//Non-IE
		myWidth = window.innerWidth;
		myHeight = window.innerHeight;
	} else if (document.documentElement && (document.documentElement.clientWidth || document.documentElement.clientHeight)) {
		//IE 6+ in 'standards compliant mode'
		myWidth = document.documentElement.clientWidth;
		myHeight = document.documentElement.clientHeight;
	} else if (document.body && (document.body.clientWidth || document.body.clientHeight)) {
		//IE 4 
		myWidth = document.body.clientWidth;
		myHeight = document.body.clientHeight;
	}
	return { width: myWidth, height: myHeight };
}

String.prototype.trim = function() {
    return this.replace(/^\s+|\s+$/g,"");
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function normalizeExactInteger(value) {
    let text = String(value ?? '0')
        .trim()
        .replace(/,/g, '');

    // Support scientific notation temporarily while old DOUBLE columns exist.
    if (/[eE]/.test(text)) {
        text = expandScientificNotation(text);
    }

    // Accept values such as "1000.000" as integer 1000.
    if (/^-?\d+\.0+$/.test(text)) {
        text = text.replace(/\.0+$/, '');
    }

    if (!/^-?\d+$/.test(text)) {
        throw new Error(
            'Expected an exact integer but received: ' + value
        );
    }

    const negative = text.startsWith('-');
    let digits = negative ? text.slice(1) : text;

    digits = digits.replace(/^0+(?=\d)/, '');

    if (digits === '0') {
        return '0';
    }

    return negative ? '-' + digits : digits;
}

function readExactIntegerFromText(text) {
    const match = String(text ?? '').match(
        /-?\d[\d,]*(?:\.\d+)?(?:[eE][+-]?\d+)?/
    );

    if (!match) {
        return '0';
    }

    return normalizeExactInteger(match[0]);
}

function countToExactInteger(
    $element,
    fromValue,
    toValue,
    {
        duration = 600,
        prefix = '',
        suffix = '',
        formatter = commify,
        isCurrent = () => true
    } = {}
) {
    if (!$element || !$element.length) return Promise.resolve();
    const node = $element[0];
    const token = {};
    node.ccExactIntegerAnimation = token;
    const win = node.ownerDocument?.defaultView || window;
    const stillCurrent = () => node.ccExactIntegerAnimation === token && isCurrent();
    const from = BigInt(normalizeExactInteger(fromValue));
    const to = BigInt(normalizeExactInteger(toValue));

    const render = value => {
        $element.text(
            prefix +
            formatter(value.toString()) +
            suffix
        );
    };

    if (from === to || duration <= 0) {
        if (stillCurrent()) render(to);
        return Promise.resolve();
    }

    const difference = to - from;

    // Animation progress uses a small fixed scale. The actual values
    // remain BigInt for the entire calculation.
    const progressScale = 1000000n;

    return new Promise(resolve => {
        const startTime = win.performance.now();

        function step(currentTime) {
            if (!stillCurrent()) { resolve(); return; }
            const elapsed = currentTime - startTime;
            const progress = Math.min(1, elapsed / duration);

            const scaledProgress = BigInt(
                Math.floor(progress * 1000000)
            );

            const current =
                from +
                (
                    difference *
                    scaledProgress /
                    progressScale
                );

            render(current);

            if (progress < 1) {
                win.requestAnimationFrame(step);
            } else {
                // Guarantee the final displayed value is exact.
                render(to);
                resolve();
            }
        }

        win.requestAnimationFrame(step);
    });
}

function expandScientificNotation(value) {
    const text = String(value ?? '').trim();

    const match = text.match(
        /^([+-]?)(\d+)(?:\.(\d*))?[eE]([+-]?\d+)$/
    );

    if (!match) {
        return text;
    }

    const sign = match[1] === '-' ? '-' : '';
    const whole = match[2];
    const fraction = match[3] || '';
    const exponent = parseInt(match[4], 10);

    const digits = whole + fraction;
    const decimalPosition = whole.length + exponent;

    let expanded;

    if (decimalPosition <= 0) {
        expanded =
            '0.' +
            '0'.repeat(-decimalPosition) +
            digits;
    } else if (decimalPosition >= digits.length) {
        expanded =
            digits +
            '0'.repeat(decimalPosition - digits.length);
    } else {
        expanded =
            digits.slice(0, decimalPosition) +
            '.' +
            digits.slice(decimalPosition);
    }

    return sign + expanded;
}

function commify(value) {
    const expanded = expandScientificNotation(value);

    const match = expanded.match(
        /^([+-]?)(\d+)(\.\d+)?$/
    );

    if (!match) {
        return expanded;
    }

    const sign = match[1];
    const whole = match[2];
    const decimal = match[3] || '';

    return (
        sign +
        whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') +
        decimal
    );
}

function fetchCharacterStats(options = {}) {
    const animateNumbers = options.animateNumbers === true;
    
    return jQuery.ajax({
        url: 'fetch_character_stats.php',
        type: 'GET',
        dataType: 'json',
        cache: false,

        success: function(rowStats) {

            if (window.receiveHeaderStats) window.receiveHeaderStats(rowStats);

            // Keep the natural Reflex resource synchronized with the shared header.
            if (rowStats.dojo_reflex && window.CCDojoHeader) {
                window.CCDojoHeader.accept(rowStats.dojo_reflex);
            }

            jQuery('.playername').text(rowStats.char_name);
            jQuery('.breedname').text(rowStats.breed_name);
            const $catnip = jQuery('#catnip');

            if (animateNumbers) {
                const previousCatnip =
                    readExactIntegerFromText($catnip.text());
            
                countToExactInteger(
                    $catnip,
                    previousCatnip,
                    rowStats.catnip,
                    {
                        duration: 600,
                        prefix: 'Catnip: '
                    }
                );
            } else {
                countToExactInteger($catnip, rowStats.catnip, rowStats.catnip, {
                    duration: 0, prefix: 'Catnip: '
                });
            }

            jQuery('#healthHeader').text('Health: ');
            jQuery('.statDivisor').text(' / ');
            jQuery('#tCurrentHealth').text(commify(rowStats.current_health));
            jQuery('#tHealth').text(commify(rowStats.max_health));
            var healthBarWidth = Math.round((rowStats.current_health / rowStats.max_health) * 100);
            jQuery('.healthBar').css('width', healthBarWidth + '%');
            jQuery('#percent_spent').text(Math.round(rowStats.spent_knowledge / rowStats.max_knowledge * 100) + '% spent');
            jQuery('#knowledgeHeader').text('Knowledge: ');
            const $spentKnowledge =
                jQuery('#tSpentKnowledge');

            if (animateNumbers) {
                const previousSpentKnowledge =
                    readExactIntegerFromText(
                        $spentKnowledge.text()
                    );
                
                countToExactInteger(
                    $spentKnowledge,
                    previousSpentKnowledge,
                    rowStats.spent_knowledge,
                    {
                        duration: 600
                    }
                );
            } else {
                $spentKnowledge.text(
                    commify(rowStats.spent_knowledge)
                );
            }

            jQuery('#tMaxKnowledge').text(commify(rowStats.max_knowledge));
            jQuery('#energyHeader').html('<img src="../assets/icons/energy-white.svg" class="inline-icon">&nbsp;Energy: ');
            jQuery('#tEnergy').text(commify(rowStats.current_energy));
            jQuery('#tMaxEnergy').text(commify(rowStats.max_energy));
            jQuery('.tLevel').text('Level: ' + commify(rowStats.level)); 
            jQuery('#bank').text('Bank (' + commify(rowStats.treats) + ')');
            jQuery('#my_cat').text('My Cat');
            
            var levelProgress = rowStats.level_progress * 100;
            var expToGo = rowStats.exp_to_go;
            jQuery('.levelBar').css('width', levelProgress + '%');
            //jQuery('.tExp').text('Exp: ' + Math.round(levelProgress) + '%'); 
            jQuery('.tExp').text(commify(Math.round(expToGo)) + ' to go'); 
        },
        error: function() {
            console.log('Error fetching character stats.');
        }
    });
}

function fetchCharacterFightStats() {
    jQuery.ajax({
        url: 'fetch_character_fight_stats.php',
        type: 'GET',
        success: function(response) {
            var rowStats = JSON.parse(response);
            if (window.receiveHeaderStats) window.receiveHeaderStats(rowStats);

            jQuery('#healthHeader').text('Health: ');
            jQuery('.statDivisor').text(' / ');
            jQuery('#tCurrentHealth').text(commify(rowStats.current_health));
            jQuery('#tHealth').text(commify(rowStats.max_health));
            var healthBarWidth = Math.round((rowStats.current_health / rowStats.max_health) * 100);
            jQuery('.healthBar').css('width', healthBarWidth + '%');
            jQuery('#energyHeader').html('<img src="../assets/icons/energy-white.svg" class="inline-icon">&nbsp;Energy: ');
            jQuery('#tEnergy').text(commify(rowStats.current_energy));
            jQuery('#tMaxEnergy').text(commify(rowStats.max_energy));
            jQuery('.tLevel').text('Level: ' + commify(rowStats.level)); 
            var levelProgress = rowStats.level_progress * 100;
            var expToGo = rowStats.exp_to_go;
            jQuery('.levelBar').css('width', levelProgress + '%');
            jQuery('.tExp').text(commify(Math.round(expToGo)) + ' to go'); 

            jQuery('#bank').text('Bank (' + commify(rowStats.treats) + ')');
            jQuery('#my_cat').text('My Cat');
        },
        error: function() {
            console.log('Error fetching character stats.');
        }
    });
}

function refetchCharacterCatnip() {
    jQuery.ajax({
        url: 'fetch_character_catnip.php',
        type: 'GET',
        dataType: 'json',
        success: function(rowStats) {
            countToExactInteger(jQuery('#catnip'), rowStats.catnip, rowStats.catnip, {
                duration: 0, prefix: 'Catnip: '
            });
        },
        error: function() {
            console.log('Error fetching character stats.');
        }
    });
}

function refetchCharacterEnergy() {
    jQuery.ajax({
        url: 'fetch_character_energy.php',
        type: 'GET',
        success: function(response) {
            var rowStats = JSON.parse(response);
            jQuery('#tEnergy').text(commify(rowStats.current_energy));
            jQuery('#tMaxEnergy').text(commify(rowStats.max_energy));
        },
        error: function() {
            console.log('Error fetching character stats.');
        }
    });
}

/*function fetchCharacterJobStats() {
    jQuery.ajax({
        url: 'fetch_character_job_stats.php',
        type: 'GET',
        success: function(response) {
            var rowStats = JSON.parse(response);
            jQuery('#catnip').text('Catnip: ' + commify(rowStats.catnip));
            jQuery('#tEnergy').text(commify(rowStats.current_energy));
            jQuery('#tMaxEnergy').text(commify(rowStats.max_energy));
            jQuery('.tLevel').text('Level: ' + commify(rowStats.level)); 
            var levelProgress = rowStats.level_progress * 100;
            var expToGo = rowStats.exp_to_go;
            jQuery('.levelBar').css('width', levelProgress + '%');
            jQuery('.tExp').text(commify(Math.round(expToGo)) + ' to go'); 
        },
        error: function() {
            console.log('Error fetching character stats.');
        }
    });
}*/

function fetchPropertyIncome() {
    jQuery.ajax({
        url: 'fetch_property_income.php',
        type: 'GET',
        success: function(response) {
            var row = JSON.parse(response);
            jQuery('#property-income').text('+' + commify( row.prop_income ));
        },
        error: function() { console.log('Error fetching income.'); }
    });
}

function fetchItemIncome() {
    jQuery.ajax({
        url: 'fetch_item_income.php',
        type: 'GET',
        success: function(response) {
            var row = JSON.parse(response);
            jQuery('#item-income').text('-' + commify( row.item_income ));
        },
        error: function() { console.log('Error fetching income.'); }
    });
}

function fetchTotalIncome() {
    jQuery.ajax({
        url: 'fetch_total_income.php',
        type: 'GET',
        success: function(response) {
            console.log('success');
            var row = JSON.parse(response);
            jQuery('#net-income').text(commify( row.prop_income ));
        },
        error: function() { console.log('Error fetching income.'); }
    });
}

function formatTime(time) {
  const minutes = Math.floor(time / 60000);
  const seconds = Math.floor((time % 60000) / 1000);
  return `${padZero(minutes)}:${padZero(seconds)}`;
}

function padZero(num) {
  return (num < 10 ? '0' : '') + num;
}



function statUpdatedAnimation(elementId, durationSeconds = 1, rootDoc) {
  const docs = [];
  if (rootDoc && rootDoc.getElementById) docs.push(rootDoc);
  docs.push(document);
  if (window.parent && window.parent.document) docs.push(window.parent.document);
  if (window.parent && window.parent.parent && window.parent.parent.document) {
    docs.push(window.parent.parent.document);
  }

  let el = null;
  let docFound = null;
  for (const d of docs) {
    el = d.getElementById(elementId);
    if (el) { docFound = d; break; }
  }
  if (!el) {
    if (window?.console?.debug) console.debug(`[statUpdatedAnimation] #${elementId} not found in frame or parents`);
    return;
  }

  let styleEl = docFound.getElementById('statAnimStyles');
  if (!styleEl) {
    styleEl = docFound.createElement('style');
    styleEl.id = 'statAnimStyles';
    styleEl.textContent = `
@keyframes fadeAnimation {
  0% { color: var(--white); }
  50% { color: var(--orange); }
  100% { color: var(--white); }
}`;
    (docFound.head || docFound.body || docFound.documentElement).appendChild(styleEl);
  }

  try {
    el.style.color = "var(--white)";
    el.style.animation = "fadeAnimation 1s infinite";
    setTimeout(() => {
      if (el && el.style) el.style.animation = "none";
    }, durationSeconds * 1000);
  } catch (e) {
    if (window?.console?.warn) console.warn(`[statUpdatedAnimation] Failed on #${elementId}:`, e);
  }
}

            



function closePopup(triggerEl) {
    var targetContainer = null;

    // Close the specific popup containing the clicked close button
    if (triggerEl && triggerEl.closest) {
        targetContainer = triggerEl.closest('.cc-popup-instance, #popupContainer');
    }

    // Fallback only for old code that still calls closePopup()
    if (!targetContainer) {
        var found = findPopupContainer();
        if (!found || !found.container) {
            console.error('popupContainer not found');
            return;
        }

        var doc = found.win.document;

        var visiblePopups = Array.from(doc.querySelectorAll('#popupContainer, .cc-popup-instance'))
            .filter(function(el) {
                return el.style.display !== 'none';
            })
            .sort(function(a, b) {
                return getPopupZIndex(a) - getPopupZIndex(b);
            });

        targetContainer = visiblePopups[visiblePopups.length - 1] || found.container;
    }

    if (!targetContainer) return;

    if (targetContainer.ccPopupCleanup) targetContainer.ccPopupCleanup();
    var popupContent = targetContainer.querySelector('.popup-content');
    if (popupContent) {
        popupContent.innerHTML = '';
    }

    // Generated stacked popups get removed completely
    if (targetContainer.classList.contains('cc-popup-instance')) {
        targetContainer.remove();
        return;
    }

    // Original base popup gets reused
    targetContainer.style.display = 'none';
}


function ensurePopupHostCloseScript(hostDoc) {
  if (!hostDoc) return;

  if (hostDoc.getElementById('ccPopupHostCloseScript')) return;

  var script = hostDoc.createElement('script');
  script.id = 'ccPopupHostCloseScript';
  script.textContent = `
      window.ccClosePopupFromButton = function(btn) {
          if (!btn || !btn.closest) return false;

          var popup = btn.closest('.cc-popup-instance, #popupContainer');
          if (!popup) return false;

          if (popup.ccPopupCleanup) popup.ccPopupCleanup();
          var content = popup.querySelector('.popup-content');
          if (content) {
              content.innerHTML = '';
          }

          if (popup.classList.contains('cc-popup-instance')) {
              popup.remove();
          } else {
              popup.style.display = 'none';
          }

          return false;
      };
  `;

  (hostDoc.head || hostDoc.body || hostDoc.documentElement).appendChild(script);
}

function getPopupCloseButtonHtml(label = 'Close') {
  return `
      <button
          type="button"
          class="popupCloseBtn"
          data-popup-close="1"
          onclick="return window.ccClosePopupFromButton(this);"
      >${label}</button>
  `;
}


/* POP UP WINDOWS */

// Checks if a number is prime
function isPrimeForPopup(num) {
    if (num <= 1) return false;
    for (let i = 2; i <= Math.sqrt(num); i++) {
        if (num % i === 0) return false;
    }
    return true;
}

// Finds the next prime number after a given number
function findNextPrime(num) {
    let primeCandidate = num + 1;
    while (!isPrimeForPopup(primeCandidate)) {
        primeCandidate += 1;
    }
    return primeCandidate;
}

// Constructs HTML for level-up popups
function constructLevelUpHtml(levelData) {
    let nextPrimeLevel = findNextPrime(levelData.level);
    let primeRefillHtml = levelData.isPrime ? '<div style="color:var(--green); font-style:italic; font-size:14px">Your energy and health have been refilled!</div><br>' : '';
    let milestoneHtml = levelData.milestoneReceived ? `<div class="boss-column" id="itemReward">
                                                          <img src="../assets/items/milestone/${levelData.milestoneReceived.item_img}" alt="${levelData.milestoneReceived.item_name}" class="icon_96 item_img hoverable-item" data-item-id="${levelData.milestoneReceived.item_id}"><br/>
                                                          <span style="font-size:12px">${levelData.milestoneReceived.item_name}</span>
                                                       </div><br>` : '';

    return `<div class="level-up-popup">
                <div style="color:var(--blue); font-size:20px"><b>Meow!</b></div>
                <div style="font-size:14px">You made it to level ${levelData.level}!</div><br>
                <div style="font-size:14px"><b>You got 1 Treat!</b></div><br>
                ${milestoneHtml}
                ${primeRefillHtml}
                <div style="color:var(--darkorange); font-size:12px"><b>Your energy and health will be refilled when you reach level ${nextPrimeLevel}</b></div>
            </div>`;
}

function constructRewardsHtml(bossRewards) {
    let html = '<div class="boss-rewards">';

    // Item Reward
    if (bossRewards.itemReward && bossRewards.itemReward.itemName) {
        html += `<div class="boss-column" id="itemReward">
                    <img src="../assets/items/boss_reward/${bossRewards.itemReward.itemImg}" alt="${bossRewards.itemReward.itemName}" class="icon_96 item_img hoverable-item" data-item-id="${bossRewards.itemReward.itemId}"><br/>
                    ${bossRewards.itemReward.itemName}
                 </div>`;
    }

    // Other rewards
    html += `<div class="boss-column" id="expReward">${commify(bossRewards.expReward)} Experience</div>
             <div class="boss-column" id="catnipReward" style="color:var(--green)">${commify(bossRewards.catnipReward)} Catnip</div>
             <div class="boss-column" id="treatReward" style="color:var(--orange)">${commify(bossRewards.treatsReward)} Treats</div>
             </div>`;

    return html;
}

function claimDailyTreat(triggerEl) {
    if (triggerEl && triggerEl.disabled) return;
    if (triggerEl) triggerEl.disabled = true;
    fetch('claim_daily_treat.php', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({})
    })
    .then(response => response.json())
    .then(data => {
        if (data.success) {
            // Close the exact claimed popup, even if another reward is stacked.
            closePopup(triggerEl);

            // 2) Show the new popup with the awarded count + final streak
            displayPopup('dailytreatClaimed', {
                awarded: data.awarded,
                streak: data.streak
            });

            // 3) Refresh user stats or whatever else you need
            fetchCharacterStats();
        } else {
            alert('Failed to claim the treat: ' + data.message);
        }
    })
    .catch(error => {
        alert('Error: ' + error);
    }).finally(() => { if (triggerEl && triggerEl.isConnected) triggerEl.disabled = false; });
}

// Function to reload the iframe
function reloadIframe() {
    var iframe = window.self; // Get the current iframe reference
    var currentSrc = iframe.location.href; // Get the current URL

    // Replace the timestamp or simply append it if not present
    var newTimestamp = new Date().getTime();
    var newSrc = currentSrc.replace(/(&|\?)timestamp=\d*/, '$1timestamp=' + newTimestamp);
    if (newSrc === currentSrc) { // Check if timestamp was not present
        newSrc += (currentSrc.includes('?') ? '&' : '?') + 'timestamp=' + newTimestamp;
    }

    // Reload the iframe with new URL
    iframe.location.href = newSrc;
}

function findPopupContainer() {
  // 1) Try this window and walk up the parent chain
  let w = window;
  for (let i = 0; i < 12; i++) {
    try {
      const el = w.document.getElementById('popupContainer');
      if (el) return { win: w, container: el };
    } catch (e) {
      // cross-origin or inaccessible frame
    }
    if (!w.parent || w === w.parent) break;
    w = w.parent;
  }

  // 2) Try from the top window, and search ALL accessible frames (BFS)
  let topWin;
  try { topWin = window.top; } catch { topWin = null; }
  if (!topWin) return null;

  const queue = [topWin];
  const seen = new Set();

  while (queue.length) {
    const cur = queue.shift();
    if (!cur || seen.has(cur)) continue;
    seen.add(cur);

    try {
      const el = cur.document.getElementById('popupContainer');
      if (el) return { win: cur, container: el };
    } catch (e) {
      // inaccessible; skip children
      continue;
    }

    // enqueue child frames
    try {
      for (let i = 0; i < cur.frames.length; i++) {
        queue.push(cur.frames[i]);
      }
    } catch (e) {}
  }

  return null;
}

function getPopupZIndex(el) {
    var z = parseInt(el.style.zIndex || getComputedStyle(el).zIndex || 1000, 10);
    return Number.isFinite(z) ? z : 1000;
}

function popupHasVisibleContent(container) {
    if (!container) return false;

    var content = container.querySelector('.popup-content');
    if (!content) return false;

    var hasContent = content.innerHTML.trim() !== '';
    var isVisible = container.style.display !== 'none';

    return hasContent && isVisible;
}

function getTopPopupZIndex(doc) {
    var popups = Array.from(doc.querySelectorAll('#popupContainer, .cc-popup-instance'));
    var maxZ = 1000;

    popups.forEach(function(p) {
        var z = getPopupZIndex(p);
        if (z > maxZ) maxZ = z;
    });

    return maxZ;
}

function pruneOldPopupInstances(doc, maxStackedPopups = 16) {
    var stacked = Array.from(doc.querySelectorAll('.cc-popup-instance'));

    // Keep the newest/highest-z popups; remove oldest/lower-z ones if somehow too many build up.
    if (stacked.length <= maxStackedPopups) return;

    stacked
        .sort(function(a, b) {
            return getPopupZIndex(a) - getPopupZIndex(b);
        })
        .slice(0, stacked.length - maxStackedPopups)
        .forEach(function(el) {
            if (el.ccPopupCleanup) el.ccPopupCleanup();
            el.remove();
        });
}

function makeStackedPopupContainer(baseContainer, hostDoc) {
    var clone = baseContainer.cloneNode(true);
    // Each stacked reward measures its own layout, even if a fight level-up is open.
    if (baseContainer.ccPopupBaseStyles) {
        clone.style.cssText = baseContainer.ccPopupBaseStyles.container || '';
        clone.querySelector('.popup-content').style.cssText = baseContainer.ccPopupBaseStyles.content || '';
    }

    // Never duplicate an ID.
    clone.removeAttribute('id');

    clone.classList.add('cc-popup-instance');
    clone.style.display = 'none';

    // Stack above all existing popups.
    clone.style.zIndex = String(getTopPopupZIndex(hostDoc) + 10);

    // Clear old content from cloned shell.
    var clonedContent = clone.querySelector('.popup-content');
    if (clonedContent) {
        clonedContent.innerHTML = '';
        if (clone.dataset.ccDailyPopup === '1') {
            ['left','top','max-width','max-height','box-sizing','overflow-y'].forEach(function(key){clonedContent.style.removeProperty(key);});
        }
    }
    delete clone.dataset.ccDailyPopup;

    // Append next to the original container so positioning/context stays the same.
    baseContainer.parentNode.appendChild(clone);

    pruneOldPopupInstances(hostDoc);

    return clone;
}

function getWritablePopupContainer(baseContainer, hostDoc) {
    // Use the original popup if it is empty/hidden.
    // If it already has content, create a stacked clone.
    if (popupHasVisibleContent(baseContainer)) {
        return makeStackedPopupContainer(baseContainer, hostDoc);
    }

    return baseContainer;
}

// A popup is anchored to the first screen, not the auto-sized iframe's height.
// Capture the geometry once: scrolling and fight iframe resizes cannot move it.
function ccAnchorScreenPopup(container, content) {
    if (container.ccPopupCleanup) container.ccPopupCleanup();
    if (!content) return function () {};
    var host = container.ownerDocument.defaultView;
    var outer = host, offsetX = 0, offsetY = 0;
    try {
        while (outer !== outer.parent && outer.frameElement) {
            var frame = outer.frameElement, parent = outer.parent;
            var rect = frame.getBoundingClientRect();
            // Document offsets describe the page with each ancestor scrolled up.
            offsetX += rect.left + (parent.scrollX || 0) + frame.clientLeft;
            offsetY += rect.top + (parent.scrollY || 0) + frame.clientTop;
            outer = parent;
        }
    } catch (_) {}
    var viewport = outer.visualViewport;
    var width = viewport ? viewport.width : outer.innerWidth;
    var height = viewport ? viewport.height : outer.innerHeight;
    var hostWidth = host.document.documentElement.clientWidth || host.innerWidth;
    var left = Math.max(0, -offsetX), right = Math.min(hostWidth, width - offsetX);
    if (right <= left) { left = 0; right = hostWidth; }
    var bottom = Math.max(160, height - offsetY);
    var centerY = height / 2 - offsetY;
    // If a tall outer header occupies most of the screen, use the visible remainder.
    if (centerY < bottom / 4 || centerY > bottom * 3 / 4) centerY = bottom / 2;
    var maxHeight = Math.max(1, 2 * Math.min(centerY - 8, bottom - centerY - 8));
    var oldContainerStyle = container.getAttribute('style');
    var oldContentStyle = content.getAttribute('style');
    container.ccPopupBaseStyles = {container:oldContainerStyle, content:oldContentStyle};
    Object.assign(container.style, {
        position: 'absolute', top: '0px', left: '0px', right: 'auto', bottom: 'auto',
        width: '100%', height: bottom + 'px', padding: '0',
        boxSizing: 'border-box', overflow: 'visible'
    });
    Object.assign(content.style, {
        position: 'absolute', top: centerY + 'px', left: ((left + right) / 2) + 'px',
        transform: 'translate(-50%, -50%)', margin: '0',
        maxWidth: Math.max(1, right - left - 16) + 'px', maxHeight: maxHeight + 'px',
        boxSizing: 'border-box', overflowY: 'auto', overflowX: 'hidden',
        overscrollBehavior: 'contain'
    });

    // Reserve a fixed minimum in the host iframe, shared by stacked popups.
    // Never derive this minimum from the iframe's changing viewport height.
    var hostFrame;
    try { hostFrame = host.frameElement; } catch (_) {}
    var reservations = host.ccPopupFrameReservations;
    if (hostFrame) {
        if (!reservations) {
            var computed = hostFrame.ownerDocument.defaultView.getComputedStyle(hostFrame).minHeight;
            reservations = host.ccPopupFrameReservations = {
                frame: hostFrame, entries: new Map(),
                original: hostFrame.style.getPropertyValue('min-height'),
                priority: hostFrame.style.getPropertyPriority('min-height'),
                minimum: computed.endsWith('px') ? parseFloat(computed) || 0 : 0,
                applied: null
            };
        }
        reservations.entries.set(container, Math.ceil(bottom));
        reserve();
    }
    function reserve() {
        var value = Math.max(reservations.minimum, ...reservations.entries.values()) + 'px';
        reservations.frame.style.setProperty('min-height', value, 'important');
        reservations.applied = value;
    }
    var disposed = false, observer;
    function cleanup() {
        if (disposed) return;
        disposed = true;
        if (observer) observer.disconnect();
        if (hostFrame && reservations) {
            reservations.entries.delete(container);
            if (reservations.entries.size) reserve();
            else {
                if (hostFrame.style.getPropertyValue('min-height') === reservations.applied &&
                    hostFrame.style.getPropertyPriority('min-height') === 'important') {
                    if (reservations.original) hostFrame.style.setProperty('min-height', reservations.original, reservations.priority);
                    else hostFrame.style.removeProperty('min-height');
                }
                delete host.ccPopupFrameReservations;
            }
        }
        // Preserve a close performed by another handler while restoring positioning.
        var closed = container.style.display === 'none';
        if (oldContainerStyle === null) container.removeAttribute('style');
        else container.setAttribute('style', oldContainerStyle);
        if (closed) container.style.display = 'none';
        if (oldContentStyle === null) content.removeAttribute('style');
        else content.setAttribute('style', oldContentStyle);
        delete container.ccPopupBaseStyles;
        delete container.ccPopupCleanup;
    }
    container.ccPopupCleanup = cleanup;
    if (host.MutationObserver && container.parentNode) {
        observer = new host.MutationObserver(function () {
            if (!container.isConnected || container.style.display === 'none') cleanup();
        });
        observer.observe(container, {attributes: true, attributeFilter: ['style']});
        observer.observe(container.parentNode, {childList: true});
    }
    return cleanup;
}

// Map a frame's client coordinates to the visible top-level viewport, including
// iframe borders, scaling and clipping. Reading geometry once avoids resize feedback.
function ccPopupFrameView(win) {
    if (win === win.parent) {
        const v = win.visualViewport;
        const left = v ? v.offsetLeft : 0, top = v ? v.offsetTop : 0;
        return {root:win,x:0,y:0,sx:1,sy:1,left,top,
            right:left+(v ? v.width : win.innerWidth),bottom:top+(v ? v.height : win.innerHeight)};
    }
    const frame = win.frameElement, parent = ccPopupFrameView(win.parent);
    const rect = frame.getBoundingClientRect();
    const sx = parent.sx * rect.width / frame.offsetWidth, sy = parent.sy * rect.height / frame.offsetHeight;
    const x = parent.x + parent.sx * rect.left + sx * frame.clientLeft;
    const y = parent.y + parent.sy * rect.top + sy * frame.clientTop;
    return {root:parent.root,x,y,sx,sy,left:Math.max(parent.left,x),top:Math.max(parent.top,y),
        right:Math.min(parent.right,x+sx*frame.clientWidth),bottom:Math.min(parent.bottom,y+sy*frame.clientHeight)};
}

function ccPlaceFightLevelUp(container, content, fight) {
    if (!fight || !fight.isConnected) return;
    let rect = fight.getBoundingClientRect();
    const win = fight.ownerDocument.defaultView;
    if (!rect.width || !rect.height) {
        const last = fight.ccLastFightBox;
        if (!last) return;
        rect = {left:last.x-win.scrollX,top:last.y-win.scrollY,width:last.width,height:last.height};
    }
    let source, host;
    try {
        source = ccPopupFrameView(fight.ownerDocument.defaultView);
        host = ccPopupFrameView(content.ownerDocument.defaultView);
    } catch (_) { return; }
    const cx = source.x + source.sx * (rect.left + rect.width/2);
    const cy = source.y + source.sy * (rect.top + rect.height/2);
    if (source.root !== host.root || !(host.sx>0 && host.sy>0) ||
        cx < Math.max(host.left,source.left) || cx > Math.min(host.right,source.right) ||
        cy < Math.max(host.top,source.top) || cy > Math.min(host.bottom,source.bottom)) return;

    const box = container.getBoundingClientRect();
    const x = (cx-host.x)/host.sx - box.left - container.clientLeft;
    const y = (cy-host.y)/host.sy - box.top - container.clientTop;
    const left = (host.left-host.x)/host.sx - box.left - container.clientLeft;
    const top = (host.top-host.y)/host.sy - box.top - container.clientTop;
    const right = left+(host.right-host.left)/host.sx, bottom = top+(host.bottom-host.top)/host.sy;
    const footer = content.querySelector('[data-cc-level-footer]'), close = footer.querySelector('button');
    const body = content.querySelector('[data-cc-level-body]');
    const viewWidth = right-left, centerX = (left+right)/2;
    if (viewWidth<=8 || bottom-top<48) return;
    // Mirror the far edge of Fight across the page center to size Close.
    const fightWidth = rect.width*source.sx/host.sx;
    const closeWidth = Math.min(viewWidth, fightWidth + 2*Math.abs(x-centerX));
    const usualWidth = Math.min(viewWidth-8, Math.max(220,content.getBoundingClientRect().width));
    const width = Math.min(viewWidth, Math.max(usualWidth,closeWidth+8));
    Object.assign(close.style,{boxSizing:'border-box',flex:'none',width:closeWidth+'px',
        minHeight:(rect.height*source.sy/host.sy)+'px',margin:'0'});
    Object.assign(body.style,{minHeight:'0',overflowY:'auto',overscrollBehavior:'contain'});
    const cardLeft = centerX-width/2;
    Object.assign(content.style,{left:cardLeft+'px',top:'0',transform:'none',width:width+'px',
        maxWidth:width+'px',maxHeight:'none',display:'flex',flexDirection:'column',overflow:'visible'});
    const style = content.ownerDocument.defaultView.getComputedStyle(content);
    const edge = side => parseFloat(style['padding'+side]) + parseFloat(style['border'+side+'Width']);
    // The footer may use the card's side padding while the reward text keeps its margins.
    Object.assign(footer.style,{flex:'0 0 auto',display:'flex',justifyContent:'center',lineHeight:'0',padding:'0',
        marginLeft:-edge('Left')+'px',marginRight:-edge('Right')+'px'});
    const buttonHeight = close.getBoundingClientRect().height;
    const above = y-top-4, below = bottom-y-4;
    const natural = content.getBoundingClientRect().height;
    const footerDepth = edge('Bottom')+buttonHeight/2;
    const putCloseFirst = natural-footerDepth>above && below>above;
    const offset = putCloseFirst ? edge('Top')+buttonHeight/2 : footerDepth;
    content.style.flexDirection = putCloseFirst ? 'column-reverse' : 'column';
    content.style.maxHeight = Math.max(buttonHeight+edge('Top')+edge('Bottom'),(putCloseFirst?below:above)+offset)+'px';
    content.style.top = (putCloseFirst ? y-offset : y+offset)+'px';
    content.style.transform = putCloseFirst ? 'none' : 'translateY(-100%)';
}

// Function to display the pop-up with dynamic content based on use-case
function displayPopup(useCaseType, data, htmlContent, fightButton) {
    var found = findPopupContainer();
    if (!found || !found.container) {
      console.error('popupContainer not found in any accessible frame');
      return;
    }

    var hostDoc = found.win.document;
    var basePopupContainer = found.container;
    var popupContainer = getWritablePopupContainer(basePopupContainer, hostDoc);

    ensurePopupHostCloseScript(hostDoc);


    var popupContent = popupContainer.querySelector('.popup-content');
    if (!popupContent) {
        console.error('popup-content element not found within popupContainer');
        return;
    }

    var content = "";

    // --- (optional) tiny helpers for safety ---
    function escapeHtml(s) {
      return String(s ?? '').replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
    }
    function escapeAttr(s) { return escapeHtml(s); }

    // Generate content based on use-case type
    switch (useCaseType) {
        case 'propertypurchase':
            content = "You've successfully purchased a new property: " + data.propertyName;
            break;
        case 'jobcompletion':
            // Expect: data = { jobName, itemId, itemImg, itemName, itemImgUrl? }
            // If backend provides a fully-formed URL, use it; else fall back to your standard items path.
            var imgUrl = data.itemImgUrl ? String(data.itemImgUrl) : ("../assets/items/award/" + String(data.itemImg || ""));
            var altTxt = data.itemName ? escapeAttr(data.itemName) : "Job Reward";
            var jobNameSafe = escapeHtml(data.jobName);
  
            content = `
                <b>Meow!</b><br><br>
                <div style='text-align:center'>
                    You have mastered <b>${jobNameSafe}</b>. You earned the following reward:
                </div>
                <br>
                <div style='text-align:center'>
                    <img src="${imgUrl}"
                         alt="${altTxt}"
                         class="icon_96 hoverable-item"
                         data-item-id="${escapeAttr(data.itemId)}">
                </div>
                <br>
                <div style='text-align:center'>
                        ${getPopupCloseButtonHtml('Close')}
                </div>
            `;
            break;
        case 'itempurchase':
            content = "You've successfully purchased an item: " + data.itemName;
            break;
        case 'levelup':
            content = fightButton
                ? "<div data-cc-level-body>" + htmlContent + "<br></div><div data-cc-level-footer style='text-align:center'>" + getPopupCloseButtonHtml('Close') + "</div>"
                : htmlContent + "<br><div style='text-align:center'>" + getPopupCloseButtonHtml('Close') + "</div>";
            break;
        case 'bossdefeated':
            content = "<b>Meow! You defeated " + data.bossName + " and received the following rewards:</b> " + htmlContent + "<br><div style='text-align:center'>" + getPopupCloseButtonHtml('Close') + "</div>";
            break;
        case 'error':
            content = `<div style="font-size:14px">${data.errorMessage}</div><br><div style='text-align:center'>` + getPopupCloseButtonHtml('Close') + `</div>`;
            break;
        case 'dailytreat':
            const streakInfo = data && data.finalStreak ? data.finalStreak : 1;
            content = `
                <b>Meow! Welcome back!</b><br><br>
                <div style='text-align:center'>
                    You are on a <strong>${streakInfo}</strong> Day Login streak!
                </div><br>
                <div style='text-align:center'>
                    <button class='popupCloseBtn' onclick='claimDailyTreat(this)'>Claim</button>
                </div>
            `;
            break;
        case 'dailytreatClaimed':
            // "data.awarded" = number of treats awarded
            // "data.streak" = final streak (from claim_daily_treat.php)
            content = `
                <b>Meow!</b><br><br>
                <div style='text-align:center'>
                    You received <strong>${data.awarded}</strong> Treat(s)!
                    <br><br>
                    This is day <strong>${data.streak}</strong> in a row!
                </div>
                <br>
                <div style='text-align:center'>
                        ${getPopupCloseButtonHtml('Close')}
                </div>
            `;
            break;
        case 'birthday':
            content = `<b>Meow! Happy Birthday!</b><br><br><div style='text-align:center'>You've been awarded the following Birthday Present!:</div>` + htmlContent + `<br><div style='text-align:center'>` + getPopupCloseButtonHtml('Close') + `</div>`;
            break;
        case 'treatsGranted':
            // data.treats (number), optional data.message, optional data.autoCloseMs
            (function(){
                var n = (data && Number.isFinite(+data.treats)) ? +data.treats : 0;
                var msg = (data && data.message)
                    ? data.message
                    : `Meow! ${n} Treat${n === 1 ? '' : 's'} have been delivered to your Champion!`;
                content = `<b>${msg}</b><br><div style='text-align:center'>` + getPopupCloseButtonHtml('Close') + `</div>`;
            })();
            break;
        case 'unsniffAllConfirmation':
            content = `
                <div style="font-size:14px; text-align:center;">Meow! You are about to unsniff ALL bots.<br/>This is <span style="color:var(--red);">irreversable</span>. Continue?</div><br>
                <div style='text-align:center'>
                    <button class='popupCloseBtn' onclick='proceedUnsniffAll("${data.action}", "${data.token}")'>Unsniff All</button>
                    ${getPopupCloseButtonHtml('Cancel')}
                </div>
            `;
            break;
        case 'bonusreward':
            // Expect: data = { jobName/title, message/msg, itemId, itemImg, itemName, itemImgUrl? }
            var bonusTitleSafe = escapeHtml(data?.jobName || data?.title || 'Bonus treasure found!');
            var bonusMsgSafe   = escapeHtml(data?.message || data?.msg || 'You dug up a special item!');
        
            var bonusItemId   = data?.itemId || data?.item_id || '';
            var bonusItemImg  = data?.itemImg || data?.item_img || '';
            var bonusItemName = data?.itemName || data?.item_name || 'Special Item';
        
            var bonusItemNameSafe = escapeHtml(bonusItemName);
        
            // Prefer backend-provided full URL if available.
            // Otherwise use the same folder as jobcompletion.
            var bonusImgUrl = data?.itemImgUrl
                ? String(data.itemImgUrl)
                : ("../assets/items/award/" + String(bonusItemImg || ""));
        
            var bonusItemHtml = '';
        
            if (bonusItemId && bonusItemImg) {
                bonusItemHtml = `
                    <br>
                    <div style="text-align:center;">
                        <img src="${escapeAttr(bonusImgUrl)}"
                             alt="${escapeAttr(bonusItemName)}"
                             class="icon_96 hoverable-item"
                             data-item-id="${escapeAttr(bonusItemId)}">
                        <br>
                        <span style="font-size:12px; color:var(--offwhite);">${bonusItemNameSafe}</span>
                    </div>
                `;
            }
        
            content = `
                <div style="text-align:center;">
                    <b>${bonusTitleSafe}</b>
                </div>
                ${bonusItemHtml}
                <br>
                <div style="font-size:14px; color:var(--offwhite); line-height:1.4; text-align:center;">
                    ${bonusMsgSafe}
                </div>
                <br>
                <div style='text-align:center'>
                    ${getPopupCloseButtonHtml('Close')}
                </div>
            `;
            break;
        case 'bountyClaimed':
            (function () {
                const amount =
                    data && data.amount !== undefined
                        ? String(data.amount)
                        : '0';
        
                const pretty = commify(amount);
        
                content = `
                    <b>Meow!</b><br><br>
                    <div style="text-align:center">
                        You claimed a bounty of
                        <strong>${pretty}</strong> catnip!
                    </div>
                    <br>
                    <div style="text-align:center">
                        ${getPopupCloseButtonHtml('Close')}
                    </div>
                `;
            })();
            break;
        default:
            content = "Default message<br><div style='text-align:center'>" + getPopupCloseButtonHtml('Close') + "</div>";
            break;
    }

    // Set content and Display the pop-up
    if (popupContainer.ccPopupCleanup) popupContainer.ccPopupCleanup();
    delete popupContainer.dataset.ccDailyPopup;
    popupContent.innerHTML = content;
    popupContainer.style.display = 'block';
    ccAnchorScreenPopup(popupContainer, popupContent);
    if (useCaseType === 'levelup' && fightButton) ccPlaceFightLevelUp(popupContainer, popupContent, fightButton);
}



// Example usage:
// displayPopup('levelup', { level: 5 });
// displayPopup('propertypurchase', { propertyName: 'Mansion' });
// displayPopup('bossdefeated', { bossName: 'Dragon' });