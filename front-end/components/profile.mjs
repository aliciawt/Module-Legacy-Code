import {apiService} from "../index.mjs";

/**
 * Create a profile component
 * @param {string} template - The ID of the template to clone
 * @param {Object} profileData - The profile data to display
 * @returns {DocumentFragment} - The profile UI
 */
function createProfile(template, {profileData, whoToFollow, isLoggedIn}) {
  if (!template || !profileData) return;
  const profileElement = document
    .getElementById(template)
    .content.cloneNode(true);

  const usernameEl = profileElement.querySelector("[data-username]");
  const bloomCountEl = profileElement.querySelector("[data-bloom-count]");
  const followingCountEl = profileElement.querySelector(
    "[data-following-count]"
  );
  const followerCountEl = profileElement.querySelector("[data-follower-count]");
  const followButtonEl = profileElement.querySelector("[data-action='follow']");
  const whoToFollowContainer = profileElement.querySelector(".profile__who-to-follow");
  // Populate with data
  usernameEl.querySelector("h2").textContent = profileData.username || "";
  usernameEl.setAttribute("href", `/profile/${profileData.username}`);
  bloomCountEl.textContent = profileData.total_blooms || 0;
  followerCountEl.textContent = profileData.followers?.length || 0;
  followingCountEl.textContent = profileData.follows?.length || 0;
  followButtonEl.setAttribute("data-username", profileData.username || "");
  
  if (!isLoggedIn || profileData.is_self) {
    followButtonEl.style.display = "none";
  } else if (profileData.is_following) {
    followButtonEl.textContent = "Unfollow";
    followButtonEl.dataset.action = "unfollow";
    followButtonEl.style.display = "block";
    followButtonEl.onclick = handleUnfollow;
  } else {
    followButtonEl.textContent = "Follow";
    followButtonEl.dataset.action = "follow";
    followButtonEl.style.display = "block";
    followButtonEl.onclick = handleFollow;
  }

  if (whoToFollow.length > 0) {
    const whoToFollowList = whoToFollowContainer.querySelector("[data-who-to-follow]");
    const whoToFollowTemplate = document.querySelector("#who-to-follow-chip");
    for (const userToFollow of whoToFollow) {
      const wtfElement = whoToFollowTemplate.content.cloneNode(true);
      const usernameLink = wtfElement.querySelector("a[data-username]");
      usernameLink.innerText = userToFollow.username;
      usernameLink.setAttribute("href", `/profile/${userToFollow.username}`);
      const followButton = wtfElement.querySelector("button");
      followButton.setAttribute("data-username", userToFollow.username);
      followButton.addEventListener("click", handleFollow);
      if (!isLoggedIn) {
        followButton.style.display = "none";
      }

      whoToFollowList.appendChild(wtfElement);
    }
  } else {
    whoToFollowContainer.innerText = "";
  }

  return profileElement;
}

async function handleFollow(event) {
  const button = event.target;
  const username = button.getAttribute("data-username");
  if (!username) return;

  try {
    button.disabled = true;
    button.textContent = 'Following...';
    
    const result = await apiService.followUser(username);
    if (result.success) {
      window.location.reload();
    } else {
      alert(result.message || 'Failed to follow');
      button.disabled = false;
      button.textContent = 'Follow';
    }
  } catch (error) {
    alert('Failed to follow');
    button.disabled = false;
    button.textContent = 'Follow';
  }
}

async function handleUnfollow(event) {
  const button = event.target;
  const username = button.getAttribute("data-username");
  if (!username) return;

  try {
    button.disabled = true;
    button.textContent = 'Unfollowing...';
    
    const result = await apiService.unfollowUser(username);
    if (result.success) {
      // Force reload with cache busting
      window.location.href = window.location.pathname + '?t=' + Date.now();
    } else {
      alert(result.message || 'Failed to unfollow');
      button.disabled = false;
      button.textContent = 'Unfollow';
    }
  } catch (error) {
    alert('Failed to unfollow');
    button.disabled = false;
    button.textContent = 'Unfollow';
  }
}

export {createProfile, handleFollow, handleUnfollow};
