/**
 * Lazy-load global widgets (dict, resources, music bar, video panel) on first user tap.
 * Loads the script only when the user opens the panel, so initial page load stays fast.
 */
(function () {
	'use strict';

	var base = document.querySelector('script[src*="lazy-panels.js"]');
	var src = base ? base.getAttribute('src') : '';
	var basePath = src ? src.replace(/\/[^/]*$/, '/') : './assets/js/';
	if (basePath.indexOf('./') === 0) basePath = basePath.slice(1);
	var prefix = document.querySelector('base') && document.querySelector('base').getAttribute('href') ? '' : (window.location.pathname.replace(/\/[^/]*$/, '/') || './');
	if (prefix === './' || prefix === '/') prefix = '';
	var scriptBase = (prefix + basePath).replace(/\/\/+/g, '/');

	function loadScript(path, callback) {
		var full = path.indexOf('http') === 0 ? path : (scriptBase + path.replace(/^\//, ''));
		if (document.querySelector('script[src*="' + path.split('/').pop() + '"]')) {
			if (callback) callback();
			return;
		}
		var s = document.createElement('script');
		s.src = full;
		s.defer = true;
		s.onload = function () { if (callback) callback(); };
		s.onerror = function () { if (callback) callback(); };
		document.body.appendChild(s);
	}

	function loadDict() {
		loadScript('dict-widget.js', function () {
			var btn = document.getElementById('global-dict-toggle');
			if (btn) setTimeout(function () { btn.click(); }, 50);
		});
	}

	function loadResources() {
		loadScript('resources-flyout.js', function () {
			var btn = document.getElementById('global-resources-toggle');
			if (btn) setTimeout(function () { btn.click(); }, 50);
		});
	}

	function loadGlobalWidgets(callback) {
		loadScript('global-widgets.js', callback || function () {});
	}

	function loadAssistant(callback) {
		loadScript('assistant.js', callback || function () {});
	}

	function withMediaConsent(title, reason, run) {
		if (window.SiteConsent && typeof window.SiteConsent.requireConsent === 'function') {
			window.SiteConsent.requireConsent('media', title, reason, run);
		} else {
			run();
		}
	}

	var dictDone = false;
	var dictToggle = document.getElementById('global-dict-toggle');
	if (dictToggle) {
		dictToggle.addEventListener('click', function (e) {
			if (dictDone) return;
			e.preventDefault();
			e.stopImmediatePropagation();
			withMediaConsent(
				'Dictionary Lookup',
				'Calls external Dictionary and Wiktionary APIs to look up word definitions.',
				function () {
					dictDone = true;
					loadDict();
				}
			);
		});
	}

	var resDone = false;
	var resToggle = document.getElementById('global-resources-toggle');
	if (resToggle) {
		resToggle.addEventListener('click', function (e) {
			if (resDone) return;
			e.preventDefault();
			e.stopImmediatePropagation();
			resDone = true;
			loadResources();
		});
	}

	var musicBar = document.getElementById('global-music-bar');
	var ytPanelToggle = document.getElementById('global-yt-panel-toggle');
	var widgetLoaded = false;

	function attachWidgetLoader(afterLoad) {
		if (widgetLoaded) {
			if (afterLoad) afterLoad();
			return;
		}
		withMediaConsent(
			'YouTube & Media Player',
			'Loads third-party YouTube/Spotify/JioSaavn embeds and saves playback state locally.',
			function () {
				widgetLoaded = true;
				loadGlobalWidgets(afterLoad);
			}
		);
	}

	if (musicBar) {
		musicBar.addEventListener('click', function (e) {
			if (widgetLoaded) return;
			e.preventDefault();
			e.stopImmediatePropagation();
			attachWidgetLoader();
		});
	}
	if (ytPanelToggle) {
		ytPanelToggle.addEventListener('click', function (e) {
			if (widgetLoaded) return;
			e.preventDefault();
			e.stopImmediatePropagation();
			attachWidgetLoader(function () {
				setTimeout(function () { ytPanelToggle.click(); }, 50);
			});
		});
	}

	// Assistant: lazy-load on first open with contextual consent check
	var assistantDone = false;
	var assistantBtn = document.getElementById('assistant-btn');
	if (assistantBtn) {
		assistantBtn.addEventListener('click', function (e) {
			if (assistantDone) return;
			e.preventDefault();
			e.stopImmediatePropagation();
			withMediaConsent(
				'Learning Chatbot',
				'Saves chat history in browser storage and can use Wikipedia or optional AI models (~80MB).',
				function () {
					assistantDone = true;
					loadAssistant(function () {
						setTimeout(function () { assistantBtn.click(); }, 50);
					});
				}
			);
		});
	}
})();
