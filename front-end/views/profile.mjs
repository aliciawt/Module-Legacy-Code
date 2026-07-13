import {renderEach, renderOne, destroy} from "../lib/render.mjs";
import {
  apiService,
  state,
  getLogoutContainer,
  getLoginContainer,
  getProfileContainer,
  getTimelineContainer,
} from "../index.mjs";
import {createLogin, handleLogin} from "../components/login.mjs";
import {createLogout, handleLogout} from "../components/logout.mjs";
import {createProfile} from "../components/profile.mjs";
import {createBloom} from "../components/bloom.mjs";

let isLoading = false;

function profileView(username) {
  if (isLoading) return;
  isLoading = true;

  destroy();

  // Only fetch if we don't have the data
  const existingProfile = state.profiles.find((p) => p.username === username);
  if (!existingProfile || !existingProfile.recent_blooms) {
    apiService.getProfile(username);
  }

  renderOne(
    state.isLoggedIn,
    getLogoutContainer(),
    "logout-template",
    createLogout
  );
  document
    .querySelector("[data-action='logout']")
    ?.addEventListener("click", handleLogout);
  renderOne(
    state.isLoggedIn,
    getLoginContainer(),
    "login-template",
    createLogin
  );
  document
    .querySelector("[data-action='login']")
    ?.addEventListener("click", handleLogin);

  const profileData = state.profiles.find((p) => p.username === username);
  if (profileData) {
    renderOne(
      {
        profileData,
        whoToFollow: state.isLoggedIn ? state.whoToFollow : [],
        isLoggedIn: state.isLoggedIn,
      },
      getProfileContainer(),
      "profile-template",
      createProfile
    );
    
    renderEach(
      profileData.recent_blooms || [],
      getTimelineContainer(),
      "bloom-template",
      createBloom
    );
  }

  setTimeout(() => {
    isLoading = false;
  }, 500);
}

export {profileView};