import {state} from "../index.mjs";

/**
 * Create a bloom component
 * @param {string} template - The ID of the template to clone
 * @param {Object} bloom - The bloom data
 * @returns {DocumentFragment} - The bloom fragment of UI, for items in the Timeline
 * btw a bloom object is composed thus
 * {"id": Number,
 * "sender": username,
 * "content": "string from textarea",
 * "sent_timestamp": "datetime as ISO 8601 formatted string"}

 */
const createBloom = (template, bloom) => {
  if (!bloom) return;

  console.log('createBloom received bloom:', bloom);
  console.log('bloom.rebloom_count:', bloom.rebloom_count);

  const bloomFrag = document.getElementById(template).content.cloneNode(true);
  const bloomParser = new DOMParser();

  const bloomArticle = bloomFrag.querySelector("[data-bloom]");
  const bloomUsername = bloomFrag.querySelector("[data-username]");
  const bloomTime = bloomFrag.querySelector("[data-time]");
  const bloomTimeLink = bloomFrag.querySelector("a:has(> [data-time])");
  const bloomContent = bloomFrag.querySelector("[data-content]");

  bloomArticle.setAttribute("data-bloom-id", bloom.id);
  bloomUsername.setAttribute("href", `/profile/${bloom.sender}`);
  bloomUsername.textContent = bloom.sender;
  bloomTime.textContent = _formatTimestamp(bloom.sent_timestamp);
  bloomTimeLink.setAttribute("href", `/bloom/${bloom.id}`);
  
  // Check if this is a rebloom (has original_bloom_id)
  if (bloom.original_bloom_id) {
    // Show rebloom attribution
    const attributionElement = document.createElement('div');
    attributionElement.className = 'rebloom-attribution';
    attributionElement.textContent = `🔁 Rebloomed from @${bloom.original_sender || 'unknown'}`;
    bloomContent.appendChild(attributionElement);
    
    // Show the original content
    const contentElement = document.createElement('div');
    contentElement.className = 'rebloom-original-content';
    contentElement.replaceChildren(
      ...bloomParser.parseFromString(_formatHashtags(bloom.content), "text/html")
        .body.childNodes
    );
    bloomContent.appendChild(contentElement);
  } else {
    // Normal bloom
    bloomContent.replaceChildren(
      ...bloomParser.parseFromString(_formatHashtags(bloom.content), "text/html")
        .body.childNodes
    );
  }

  // Check if current user has rebloomed this
  const currentUser = state.currentUser;
  const count = bloom.rebloom_count || 0;
  
  // If this bloom is a rebloom created by the current user, mark as rebloomed
  const isUserRebloom = bloom.original_bloom_id && bloom.sender === currentUser;
  const hasRebloomed = isUserRebloom || (bloom.rebloomers && bloom.rebloomers.some(r => r.username === currentUser));

  // Add rebloom button
  const rebloomButton = document.createElement('button');
  rebloomButton.type = 'button';
  rebloomButton.className = 'rebloom-button';
  if (hasRebloomed) {
    rebloomButton.classList.add('rebloomed');
    // For reblooms, show a different message
    if (isUserRebloom) {
      rebloomButton.textContent = `✅ You rebloomed this`;
    } else {
      rebloomButton.textContent = `✅ Rebloomed (${count})`;
    }
    rebloomButton.disabled = true;
  } else {
    rebloomButton.textContent = `🔁 Rebloom (${count})`;
  }
  rebloomButton.dataset.action = 'rebloom';
  rebloomButton.dataset.bloomId = bloom.id;
  bloomArticle.appendChild(rebloomButton);

  // Show rebloomers if any
  if (bloom.rebloomers && bloom.rebloomers.length > 0) {
    const rebloomInfo = document.createElement('div');
    rebloomInfo.className = 'rebloom-info';
    const names = bloom.rebloomers.map(r => r.username).join(', ');
    rebloomInfo.textContent = `🔄 Rebloomed by: ${names}`;
    bloomArticle.appendChild(rebloomInfo);
  }

  return bloomFrag;
};

function _formatHashtags(text) {
  if (!text) return text;
  return text.replace(
    /#(\w+)/g,
    (match, hashtag) => `<a href="/hashtag/${hashtag}">#${hashtag}</a>`
  );
}

function _formatTimestamp(timestamp) {
  if (!timestamp) return "";

  try {
    const date = new Date(timestamp);
    const now = new Date();
    const diffSeconds = Math.floor((now - date) / 1000);

    // Less than a minute
    if (diffSeconds < 60) {
      return `${diffSeconds}s`;
    }

    // Less than an hour
    const diffMinutes = Math.floor(diffSeconds / 60);
    if (diffMinutes < 60) {
      return `${diffMinutes}m`;
    }

    // Less than a day
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) {
      return `${diffHours}h`;
    }

    // Less than a week
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 7) {
      return `${diffDays}d`;
    }

    // Format as month and day for older dates
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
    }).format(date);
  } catch (error) {
    console.error("Failed to format timestamp:", error);
    return "";
  }
}

export {createBloom};