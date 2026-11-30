/**
 * Upwork Notify mailbox watcher.
 * Generated for one Gmail account. Do not put a Telegram bot token in this file.
 * The dashboard is the only place that stores the bot token.
 */
var WEBHOOK_BASE_URL = __WEBHOOK_BASE_URL__;
var ACCOUNT_ID = __ACCOUNT_ID__;
var API_KEY = __API_KEY__;
var OVERLAP_MS = 10 * 60 * 1000;
var MAX_SEEN = 250;

function getSettings() {
  return {
    webhookBaseUrl: WEBHOOK_BASE_URL,
    accountId: ACCOUNT_ID,
    apiKey: API_KEY
  };
}

function props_() {
  return PropertiesService.getScriptProperties();
}

function loadState_() {
  var stored = props_();
  var seenRaw = stored.getProperty("seenIds");
  var seen = [];
  if (seenRaw) {
    try {
      var parsed = JSON.parse(seenRaw);
      if (Array.isArray(parsed)) seen = parsed;
    } catch (error) {
      seen = [];
    }
  }
  return {
    cursorMs: Number(stored.getProperty("cursorMs") || "0"),
    primed: stored.getProperty("primed") === "1",
    allowOverlap: stored.getProperty("allowOverlap") === "1",
    seen: seen
  };
}

function saveState_(state) {
  var seen = state.seen.slice(-MAX_SEEN);
  props_().setProperties({
    cursorMs: String(state.cursorMs),
    primed: state.primed ? "1" : "0",
    allowOverlap: state.allowOverlap ? "1" : "0",
    seenIds: JSON.stringify(seen)
  });
}

function removeTriggers() {
  var triggers = ScriptApp.getProjectTriggers();
  for (var i = 0; i < triggers.length; i++) {
    if (triggers[i].getHandlerFunction() === "forwardUpworkMessages") {
      ScriptApp.deleteTrigger(triggers[i]);
    }
  }
}

function setup() {
  removeTriggers();
  ScriptApp.newTrigger("forwardUpworkMessages").timeBased().everyMinutes(1).create();
  var state = loadState_();
  state.cursorMs = Date.now();
  state.primed = true;
  state.allowOverlap = false;
  state.seen = [];
  saveState_(state);
  var heartbeat = sendHeartbeat_(true, "");
  if (!heartbeat.ok) throw new Error(heartbeat.error || "Webhook heartbeat failed.");
  Logger.log("Trigger installed. Historical mail was not sent. Cursor starts now.");
}

function forwardUpworkMessages() {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(20000);
  } catch (error) {
    return;
  }
  try {
    forwardLocked_();
  } catch (error) {
    sendHeartbeat_(false, String(error && error.message ? error.message : error));
  } finally {
    lock.releaseLock();
  }
}

function forwardLocked_() {
  var state = loadState_();
  if (!state.primed) {
    state.cursorMs = Date.now();
    state.primed = true;
    state.allowOverlap = false;
    saveState_(state);
    sendHeartbeat_(true, "");
    return;
  }

  var lowerBound = state.allowOverlap ? state.cursorMs - OVERLAP_MS : state.cursorMs;
  var messages = listUpworkMessages_(lowerBound);
  messages.sort(function (left, right) {
    return left.getDate().getTime() - right.getDate().getTime();
  });

  var cursor = state.cursorMs;
  var failed = "";
  for (var i = 0; i < messages.length; i++) {
    var message = messages[i];
    var messageId = message.getId();
    var receivedMs = message.getDate().getTime();
    if (state.seen.indexOf(messageId) !== -1) {
      cursor = Math.max(cursor, receivedMs);
      continue;
    }
    var result = sendMessage_(message, false);
    if (!result.ok) {
      failed = result.error || "Webhook request failed.";
      break;
    }
    state.seen.push(messageId);
    cursor = Math.max(cursor, receivedMs);
  }

  if (failed) {
    state.cursorMs = cursor;
    saveState_(state);
    sendHeartbeat_(false, failed);
    return;
  }

  state.cursorMs = Date.now();
  state.allowOverlap = true;
  saveState_(state);
  sendHeartbeat_(true, "");
}

function testLatest() {
  var messages = listUpworkMessages_(0);
  if (!messages.length) throw new Error("No Upwork message notification was found in this Gmail account.");
  messages.sort(function (left, right) {
    return right.getDate().getTime() - left.getDate().getTime();
  });
  var result = sendMessage_(messages[0], true);
  if (!result.ok) throw new Error(result.error || "Webhook request failed.");
  Logger.log("Sent the latest Upwork message as a test. The saved cursor was not changed.");
}

function testSample() {
  var now = new Date();
  var result = sendToWebhook("/api/webhooks/upwork", {
    accountId: ACCOUNT_ID,
    gmailMessageId: "sample-" + now.getTime(),
    sender: "Upwork Notification <noreply@email.upwork.com>",
    recipient: recipient_(),
    subject: "John Smith sent you a message",
    text: "Hi Alex,\n\nThanks for your proposal. I would like to discuss the project.\n\nhttps://www.upwork.com/ab/messages/rooms/sample",
    html: "",
    receivedAt: now.toISOString(),
    detectedAt: now.toISOString(),
    test: true
  });
  if (!result.ok) throw new Error(result.error || "Webhook request failed.");
  Logger.log("Sent a sample notification. The saved cursor was not changed.");
}

function checkSetup() {
  var result = sendToWebhook("/api/webhooks/check", { accountId: ACCOUNT_ID });
  if (!result.ok) throw new Error(result.error || "Webhook check failed.");
  Logger.log("Webhook accepted this account.");
  return result.body;
}

function sendToWebhook(path, payload) {
  var settings = getSettings();
  var base = String(settings.webhookBaseUrl || "").replace(/\/$/, "");
  if (!base || !settings.accountId || !settings.apiKey) {
    return { ok: false, error: "Webhook URL, account ID, or API key is missing." };
  }
  try {
    var response = UrlFetchApp.fetch(base + path, {
      method: "post",
      contentType: "application/json",
      headers: { Authorization: "Bearer " + settings.apiKey },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    var status = response.getResponseCode();
    var text = response.getContentText() || "";
    var body = {};
    try {
      body = JSON.parse(text);
    } catch (error) {
      body = {};
    }
    if (status >= 200 && status < 300) return { ok: true, ignored: Boolean(body.ignored), body: body };
    return { ok: false, error: body.error || ("Webhook returned HTTP " + status) };
  } catch (error) {
    return { ok: false, error: String(error && error.message ? error.message : error) };
  }
}

function sendMessage_(message, isTest) {
  var now = new Date();
  return sendToWebhook("/api/webhooks/upwork", {
    accountId: ACCOUNT_ID,
    gmailMessageId: isTest ? "test-" + message.getId() + "-" + now.getTime() : message.getId(),
    sender: message.getFrom() || "",
    recipient: message.getTo() || recipient_(),
    subject: message.getSubject() || "",
    text: clip_(message.getPlainBody() || "", 400000),
    html: clip_(message.getBody() || "", 800000),
    receivedAt: message.getDate().toISOString(),
    detectedAt: now.toISOString(),
    test: isTest
  });
}

function sendHeartbeat_(ok, error) {
  return sendToWebhook("/api/webhooks/heartbeat", {
    accountId: ACCOUNT_ID,
    ok: ok,
    error: error ? String(error).slice(0, 300) : null
  });
}

function listUpworkMessages_(lowerBoundMs) {
  var query = "from:email.upwork.com subject:(message OR messages)";
  if (lowerBoundMs > 0) query += " after:" + gmailAfter_(lowerBoundMs);
  var threads = GmailApp.search(query, 0, 50);
  var messages = [];
  for (var i = 0; i < threads.length; i++) {
    var threadMessages = threads[i].getMessages();
    for (var j = 0; j < threadMessages.length; j++) {
      var message = threadMessages[j];
      if (lowerBoundMs > 0 && message.getDate().getTime() < lowerBoundMs) continue;
      if (!isUpworkMessage_(message)) continue;
      messages.push(message);
    }
  }
  return messages;
}

function isUpworkMessage_(message) {
  var from = String(message.getFrom() || "");
  var address = emailAddress_(from);
  if (!/(^|\.)email\.upwork\.com$/i.test(addressDomain_(address))) return false;
  return /message/i.test(String(message.getSubject() || ""));
}

function emailAddress_(value) {
  var match = String(value).match(/<([^>]+)>/);
  return (match ? match[1] : value).trim().toLowerCase();
}

function addressDomain_(address) {
  var at = address.lastIndexOf("@");
  return at === -1 ? "" : address.slice(at + 1);
}

function gmailAfter_(ms) {
  var date = new Date(ms);
  return date.getFullYear() + "/" + pad_(date.getMonth() + 1) + "/" + pad_(date.getDate());
}

function pad_(value) {
  return value < 10 ? "0" + value : String(value);
}

function recipient_() {
  try {
    return Session.getActiveUser().getEmail() || "me@gmail.com";
  } catch (error) {
    return "me@gmail.com";
  }
}

function clip_(value, max) {
  var text = String(value || "");
  return text.length > max ? text.slice(0, max) : text;
}
