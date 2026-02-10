// --- Auth Modal UI & Logic ---
/* app.js - UI logic for Eastern Shore Auction
   All code is commented to ease a future Firebase/Firestore integration. */

// Firebase SDK imports (module-based, CDN)
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getAuth,
  onAuthStateChanged,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore,
  doc,
  setDoc,
  updateDoc,
  runTransaction,
  serverTimestamp,
  getDoc,
  collection,
  addDoc,
  getDocs,
  onSnapshot,
  query,
  where,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getStorage,
  ref,
  uploadBytesResumable,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// Firebase configuration (provided by the project)
const firebaseConfig = {
  apiKey: "AIzaSyB8D4h2BxvawJAVVNftW8RGhcijOoT6OPQ",
  authDomain: "jamie-auction.firebaseapp.com",
  projectId: "jamie-auction",
  storageBucket: "jamie-auction.firebasestorage.app",
  messagingSenderId: "806495044599",
  appId: "1:806495044599:web:d542ce0b60141918b524f2"
};

// Initialize Firebase app + Auth instance.
const firebaseApp = initializeApp(firebaseConfig);
const auth = getAuth(firebaseApp);
const db = getFirestore(firebaseApp);
const storage = getStorage(firebaseApp);
let currentUser = null;
let modalShown = false;
let pendingBid = null;
const endedUpdates = new Set();
let currentAvatarUrl = "";
let currentLotId = null;
let viewerListenerSet = false;
let auctionStartListenerSet = false;
let currentLot = null;
let selectedRating = 0;
let profileListenerUserId = "";
let chatUnsubscribe = null;
let currentProfileUserId = "";
const profileCache = {
  displayName: "",
  city: "",
  phone: "",
  bio: "",
  paymentMethods: [],
  email: ""
};
let flashMinutes = 0;

function updateProfileEditorVisibility(authUser, profileEmail) {
  if (!dom.accountEditor || !dom.editToggle || !dom.profileForm) return;
  const isOwner = !!(
    authUser &&
    authUser.email &&
    profileEmail &&
    authUser.email === profileEmail
  );
  if (isOwner) {
    dom.accountEditor.classList.remove("is-hidden");
    dom.editToggle.classList.remove("is-hidden");
    dom.editToggle.textContent = "Edit Profile";
  } else {
    dom.profileForm.classList.add("is-hidden");
    dom.editToggle.classList.add("is-hidden");
    dom.accountEditor.classList.add("is-hidden");
  }
}

function fillProfileFormFromCache() {
  if (dom.profileDisplayName) dom.profileDisplayName.value = profileCache.displayName || currentUser?.displayName || "";
  if (dom.profileCity) dom.profileCity.value = profileCache.city || "";
  if (dom.profilePhone) dom.profilePhone.value = profileCache.phone || "";
  if (dom.profileBio) dom.profileBio.value = profileCache.bio || "";
  if (dom.paymentMethods) {
    const methods = Array.isArray(profileCache.paymentMethods) ? profileCache.paymentMethods : [];
    dom.paymentMethods.querySelectorAll("[data-payment-method]").forEach((input) => {
      input.checked = methods.includes(input.value);
    });
  }
}

// Use Firestore data for live auctions.
let lots = [];

// Cache frequently used DOM nodes for performance and clarity.
const dom = {
  auctionGrid: document.querySelector("[data-auction-grid]"),
  endedGrid: document.querySelector("[data-ended-grid]"),
  detailRoot: document.querySelector("[data-auction-detail]"),
  bidForm: document.querySelector("[data-bid-form]"),
  bidFormRoot: document.querySelector("[data-bid-form-root]"),
  bidInput: document.querySelector("[data-bid-input]"),
  bidHistory: document.querySelector("[data-bid-history]"),
  currentBid: document.querySelector("[data-current-bid]"),
  bidCount: document.querySelector("[data-bid-count]"),
  timeRemaining: document.querySelector("[data-time-remaining]"),
  viewerCount: document.querySelector("[data-viewer-count]"),
  detailImage: document.querySelector("[data-detail-image]"),
  detailTitle: document.querySelector("[data-detail-title]"),
  detailCity: document.querySelector("[data-detail-city]"),
  detailDescription: document.querySelector("[data-detail-description]"),
  lotNumberLine: document.querySelector("[data-lot-number]"),
  flashStartLine: document.querySelector("[data-flash-start-line]"),
  detailPrev: document.querySelector("[data-detail-prev]"),
  detailNext: document.querySelector("[data-detail-next]"),
  sellerName: document.querySelector("[data-seller-name]"),
  sellerRating: document.querySelector("[data-seller-rating]"),
  sellerLink: document.querySelector("[data-seller-link]"),
  emailSeller: document.querySelector("[data-email-seller]"),
  statusMessage: document.querySelector("[data-status-message]"),
  auctionModal: document.querySelector("[data-auction-modal]"),
  modalTitle: document.querySelector("[data-modal-title]"),
  modalMessage: document.querySelector("[data-modal-message]"),
  modalClose: document.querySelector("[data-modal-close]"),
  bidModal: document.querySelector("[data-bid-modal]"),
  bidModalMessage: document.querySelector("[data-bid-modal-message]"),
  bidConfirm: document.querySelector("[data-bid-confirm]"),
  bidCancel: document.querySelector("[data-bid-cancel]"),
  userMaxNote: document.querySelector("[data-user-max]"),
  startAuction: document.querySelector("[data-start-auction]"),
  flashEdit: document.querySelector("[data-flash-edit]"),
  flashStartEdit: document.querySelector("[data-flash-start-edit]"),
  flashSave: document.querySelector("[data-flash-save]"),
  ratingSection: document.querySelector("[data-rating-section]"),
  ratingCount: document.querySelector("[data-rating-count]"),
  ratingList: document.querySelector("[data-rating-list]"),
  ratingForm: document.querySelector("[data-rating-form]"),
  ratingStars: document.querySelector("[data-rating-stars]"),
  ratingReview: document.querySelector("[data-rating-review]"),
  ratingMessage: document.querySelector("[data-rating-message]"),
  ratingRole: document.querySelector("[data-rating-role]"),
  flashSellerModal: document.querySelector("[data-flash-seller-modal]"),
  flashSellerClose: document.querySelector("[data-flash-seller-close]"),
  authStatus: document.querySelector("[data-auth-status]"),
  authEmail: document.querySelector("[data-auth-email]"),
  authPassword: document.querySelector("[data-auth-password]"),
  authSignIn: document.querySelector("[data-auth-signin]"),
  authSignUp: document.querySelector("[data-auth-signup]"),
  authGoogle: document.querySelector("[data-auth-google]"),
  postAuction: document.querySelector("[data-post-auction]"),
  authSignOut: document.querySelector("[data-auth-signout]"),
  authMessage: document.querySelector("[data-auth-message]"),
  authCard: document.querySelector("[data-auth-card]"),
  authFields: document.querySelector("[data-auth-fields]"),
  authActions: document.querySelector("[data-auth-actions]"),
  accountPage: document.querySelector("[data-account-page]"),
  accountName: document.querySelector("[data-account-name]"),
  accountEmail: document.querySelector("[data-account-email]"),
  accountBio: document.querySelector("[data-account-bio]"),
  accountRating: document.querySelector("[data-account-rating]"),
  accountPayments: document.querySelector("[data-account-payments]"),
  accountCreated: document.querySelector("[data-account-created]"),
  accountPhoto: document.querySelector("[data-account-photo]"),
  accountEditor: document.querySelector("[data-account-editor]"),
  profileRatingModal: document.querySelector("[data-profile-rating-modal]"),
  profileRatingClose: document.querySelector("[data-profile-rating-close]"),
  profileRatingTitle: document.querySelector("[data-profile-rating-title]"),
  profileRatingSummary: document.querySelector("[data-profile-rating-summary]"),
  profileRatingList: document.querySelector("[data-profile-rating-list]"),
  profileForm: document.querySelector("[data-profile-form]"),
  profileDisplayName: document.querySelector("[data-profile-display-name]"),
  profileCity: document.querySelector("[data-profile-city]"),
  profilePhone: document.querySelector("[data-profile-phone]"),
  profileBio: document.querySelector("[data-profile-bio]"),
  profileAvatar: document.querySelector("[data-profile-avatar]"),
  paymentMethods: document.querySelector("[data-payment-methods]"),
  profileMessage: document.querySelector("[data-profile-message]"),
  uploadStatus: document.querySelector("[data-upload-status]"),
  accountLink: document.querySelector("[data-account-link]"),
  accountSections: document.querySelectorAll("[data-account-section]"),
  editToggle: document.querySelector("[data-edit-toggle]"),
  postForm: document.querySelector("[data-post-form]"),
  postTitle: document.querySelector("[data-post-title]"),
  postDescription: document.querySelector("[data-post-description]"),
  postCity: document.querySelector("[data-post-city]"),
  postStartingBid: document.querySelector("[data-post-starting-bid]"),
  postFlashStart: document.querySelector("[data-post-flash-start]"),
  postImages: document.querySelector("[data-post-images]"),
  postUploadStatus: document.querySelector("[data-post-upload-status]"),
  postMessage: document.querySelector("[data-post-message]"),
  flashButtons: document.querySelectorAll("[data-flash-minutes]"),
  chatList: document.querySelector("[data-chat-list]"),
  chatForm: document.querySelector("[data-chat-form]"),
  chatInput: document.querySelector("[data-chat-input]"),
  chatStatus: document.querySelector("[data-chat-status]"),
  wonBody: document.querySelector("[data-won-body]"),
  soldBody: document.querySelector("[data-sold-body]"),
  wonWrap: document.querySelector("[data-won-wrap]"),
  soldWrap: document.querySelector("[data-sold-wrap]"),
  collapseWon: document.querySelector("[data-collapse-won]"),
  collapseSold: document.querySelector("[data-collapse-sold]")
};

// If loading a public profile, start listening immediately (no auth required).
if (dom.accountSections) {
  const initialProfileUserId = getUserIdFromUrl();
  if (initialProfileUserId) {
    loadUserProfile(initialProfileUserId, null);
  }
}

// Prevent auth UI flash before Firebase resolves.
if (dom.authCard) {
  dom.authCard.classList.add("is-hidden");
}

// Helper to format currency consistently.
function formatCurrency(amount) {
  const value = Number(amount) || 0;
  return `$${value.toFixed(2)}`;
}

// Helper to format a time difference in a friendly way.
function formatTimeRemaining(ms) {
  if (ms === null || Number.isNaN(ms)) return "Not started";
  if (ms <= 0) return "Ended";
  return formatDurationDHMS(ms);
}

function formatDurationDHMS(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0 || days > 0) parts.push(`${hours}h`);
  if (minutes > 0 || hours > 0 || days > 0) parts.push(`${minutes}m`);
  parts.push(`${seconds}s`);
  return parts.join(" ");
}

function formatAuctionLength(minutes) {
  if (!minutes || Number.isNaN(minutes)) return "";
  if (minutes % 1440 === 0) return `${minutes / 1440}d`;
  if (minutes % 60 === 0) return `${minutes / 60}h`;
  return `${minutes}m`;
}

function updateBidInputRules(currentBid) {
  if (!dom.bidInput) return;
  const bidValue = Number(currentBid) || 0;
  if (bidValue < 20) {
    dom.bidInput.step = "0.01";
    dom.bidInput.min = "0.01";
    dom.bidInput.inputMode = "decimal";
  } else {
    dom.bidInput.step = "1";
    dom.bidInput.min = "1";
    dom.bidInput.inputMode = "numeric";
  }
}

function getFlashStartDisplay(lot) {
  if (!lot.flashDurationMinutes || !lot.flashStartAt) return "";
  if (lot.endTime) {
    return "Live";
  }
  const diff = lot.flashStartAt - Date.now();
  const label = diff >= 0 ? "Until Estimated Start" : "Past Start Time";
  const absMs = Math.abs(diff);
  return `${label}: ${formatDurationDHMS(absMs)}`;
}

// Read lotId from the query string for the detail page.
function getLotIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("lotId");
}

function getLotNumberFromUrl() {
  const params = new URLSearchParams(window.location.search);
  const value = params.get("lot");
  return value ? Number(value) : null;
}

function getUserIdFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return params.get("user") || "";
}

// Render auction cards on the landing page.
function renderAuctionCards() {
  if (!dom.auctionGrid) return;

  if (!lots || lots.length === 0) {
    dom.auctionGrid.innerHTML =
      "<div class=\"detail-card\"><h2>No active auctions yet</h2><p>Check back soon for new local listings.</p></div>";
    return;
  }

  const now = Date.now();
  const sortedLots = [...lots].sort((a, b) => {
    const aLive = a.endTime && a.endTime > now;
    const bLive = b.endTime && b.endTime > now;
    if (aLive && !bLive) return -1;
    if (!aLive && bLive) return 1;
    if (aLive && bLive) {
      return (a.endTime || Number.POSITIVE_INFINITY) - (b.endTime || Number.POSITIVE_INFINITY);
    }
    const aStart = a.flashStartAt || Number.POSITIVE_INFINITY;
    const bStart = b.flashStartAt || Number.POSITIVE_INFINITY;
    return aStart - bStart;
  });
  dom.auctionGrid.innerHTML = sortedLots
    .map((lot) => {
      const bidCount = lot.bids.length;
      const lotParam = lot.lotNumber ? `lot=${lot.lotNumber}` : `lotId=${lot.id}`;
      let timeLabel = "";
      let timeLabelHtml = "";
      let timeLabelText = "";
      let timeLabelClass = "";
      let showTimeRow = true;
      let timeHeaderText = "Estimated Start Time";
      if (lot.flashDurationMinutes && lot.flashStartAt) {
        if (lot.endTime) {
          showTimeRow = true;
          timeHeaderText = "Live";
          timeLabelText = "";
          timeLabelClass = "live-badge";
        } else {
          const diff = lot.flashStartAt - Date.now();
          timeLabelText = formatDurationDHMS(Math.abs(diff));
          timeHeaderText = diff < 0 ? "Past Estimated Start Time" : "Estimated Start Time";
        }
        timeLabelHtml = timeLabelText;
      } else {
        const timeRemaining = formatTimeRemaining(lot.endTime ? lot.endTime - Date.now() : null);
        timeLabel =
          timeRemaining === "Ended"
            ? "Ended"
            : timeRemaining === "Not started"
              ? "Not started"
              : timeRemaining;
        timeLabelHtml = timeLabel;
        timeLabelText = timeLabel;
      }
      const sellerText = lot.ownerName ? ` • Seller: ${lot.ownerName}` : "";
      const lengthText =
        lot.flashDurationMinutes && !lot.endTime
          ? ` • Length: ${formatAuctionLength(lot.flashDurationMinutes)}`
          : "";
      return `
        <a class="auction-card" href="auction.html?${lotParam}" aria-label="View auction for ${lot.title}">
          <img src="${lot.images[0]}" alt="${lot.title}" loading="lazy" />
          <div class="card-body">
            <div class="location-tag">${lot.city}</div>
            <div class="card-title">${lot.title}</div>
            <div class="location-line">Lot #${lot.lotNumber || "—"}${sellerText}${lengthText}</div>
            <div class="auction-meta">
              <div class="meta-row">
                <span>Current bid</span>
                <strong>${formatCurrency(lot.currentBid)}</strong>
              </div>
              <div class="meta-row">
                <span>${bidCount} Bids</span>
                <span></span>
              </div>
              ${
                showTimeRow
                  ? `<div class="meta-row" data-time-row>
                <span data-time-label class="${timeLabelClass}">${timeHeaderText}</span>
                <span data-time-remaining class="${timeLabelClass}">${timeLabelHtml}</span>
              </div>`
                  : ""
              }
            </div>
          </div>
        </a>
      `;
    })
    .join("");
}

// Render ended auction cards on the ended-auctions page.
function renderEndedAuctionCards() {
  if (!dom.endedGrid) return;

  const now = Date.now();
  const endedLots = [...lots].filter((lot) => lot.endTime && lot.endTime <= now);

  if (endedLots.length === 0) {
    dom.endedGrid.innerHTML =
      "<div class=\"detail-card\"><h2>No ended auctions yet</h2><p>Check back soon for completed listings.</p></div>";
    return;
  }

  endedLots.sort((a, b) => b.endTime - a.endTime);

  dom.endedGrid.innerHTML = endedLots
    .map((lot) => {
      const bidCount = lot.bids.length;
      const lotParam = lot.lotNumber ? `lot=${lot.lotNumber}` : `lotId=${lot.id}`;
      return `
        <a class="auction-card" href="auction.html?${lotParam}" aria-label="View auction for ${lot.title}">
          <img src="${lot.images[0]}" alt="${lot.title}" loading="lazy" />
          <div class="card-body">
            <div class="location-tag">${lot.city}</div>
            <div class="card-title">${lot.title}</div>
            <div class="location-line">Lot #${lot.lotNumber || "—"}</div>
            <div class="auction-meta">
              <div class="meta-row">
                <span>Final bid</span>
                <strong>${formatCurrency(lot.currentBid)}</strong>
              </div>
              <div class="meta-row">
                <span>${bidCount} bids</span>
                <span>Ended</span>
              </div>
            </div>
          </div>
        </a>
      `;
    })
    .join("");
}

// Render the detail page with a specific lot.
function renderAuctionDetail(lot) {
  if (!dom.detailRoot || !lot) return;
  currentLotId = lot.id;
  currentLot = lot;

  // Populate core detail fields.
  dom.detailImage.src = lot.images[0];
  dom.detailImage.alt = lot.title;
  dom.detailTitle.textContent = lot.title;
  if (dom.lotNumberLine) {
    dom.lotNumberLine.textContent = lot.lotNumber ? `Lot #${lot.lotNumber}` : "";
  }
  if (dom.flashStartLine) {
    if (lot.flashDurationMinutes && lot.flashStartAt) {
      const startDate = new Date(lot.flashStartAt);
      const startText = `Auction start (planned): ${startDate.toLocaleDateString()} ${startDate.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
      const lengthText =
        !lot.endTime && lot.flashDurationMinutes
          ? ` • Auction length: ${formatAuctionLength(lot.flashDurationMinutes)}`
          : "";
      dom.flashStartLine.textContent = `${startText}${lengthText}`;
    } else {
      dom.flashStartLine.textContent = "";
    }
  }
  dom.detailCity.textContent = lot.city;
  dom.detailDescription.textContent = lot.description;
  const winningBid = getWinningBid(lot);
  const currentLeader = lot.currentBidderName || winningBid?.bidder || "";
  const winnerName = currentLeader ? ` - ${currentLeader}` : "";
  dom.currentBid.textContent = `${formatCurrency(lot.currentBid)}${winnerName}`;
  updateBidInputRules(lot.currentBid);
  dom.bidCount.textContent = `${lot.bids.length} bids`;
  if (dom.sellerName) {
    dom.sellerName.textContent = lot.ownerName || lot.ownerEmail || "Local Seller";
  }
  if (dom.sellerLink && lot.ownerId) {
    dom.sellerLink.href = `profile.html?user=${lot.ownerId}`;
  }
  if (dom.emailSeller) {
    if (lot.ownerEmail) {
      dom.emailSeller.href = `mailto:${lot.ownerEmail}`;
    } else {
      dom.emailSeller.removeAttribute("href");
    }
  }

  // Render bid history (ratings applied after rating load).
  renderBidHistory(lot, {});

  // Update the initial countdown.
  const remainingMs = lot.endTime ? lot.endTime - Date.now() : null;
  dom.timeRemaining.textContent = formatTimeRemaining(remainingMs);
  updateUserMaxNote(lot);

  // Initialize viewer presence once we know the lot id.
  setupViewerPresence(lot.id);

  // Flash auction start button (seller only, not started yet).
  if (dom.startAuction) {
    const isSeller = currentUser && lot.ownerId && currentUser.uid === lot.ownerId;
    if (isSeller && lot.flashDurationMinutes && !lot.endTime) {
      dom.startAuction.classList.remove("is-hidden");
      if (dom.flashSellerModal) {
        dom.flashSellerModal.classList.remove("is-hidden");
      }
    } else {
      dom.startAuction.classList.add("is-hidden");
    }
  }

  if (dom.flashEdit) {
    const isSeller = currentUser && lot.ownerId && currentUser.uid === lot.ownerId;
    if (isSeller && lot.flashDurationMinutes && !lot.endTime) {
      dom.flashEdit.classList.remove("is-hidden");
      if (dom.flashStartEdit && lot.flashStartAt) {
        const d = new Date(lot.flashStartAt);
        const pad = (v) => String(v).padStart(2, "0");
        dom.flashStartEdit.value = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      }
    } else {
      dom.flashEdit.classList.add("is-hidden");
    }
  }

  // Listen for flash auction start and refresh all viewers.
  setupAuctionStartListener(lot.id, lot.endTime);

  // Load ratings for ended auctions.
  loadRatings(lot);
}

// Load ratings and display count + list.
async function loadRatings(lot) {
  if (!dom.ratingSection || !lot) return;
  try {
    const ratingsRef = collection(db, "auctions", lot.id, "ratings");
    const snapshot = await getDocs(ratingsRef);
    const items = snapshot.docs.map((docSnap) => docSnap.data());
    const count = items.length;
    const hasSellerReview = items.some((r) => r.raterRole === "Seller");
    const hasWinnerReview = items.some((r) => r.raterRole === "Winner");
    const bothSubmitted = hasSellerReview && hasWinnerReview;
    const hasUserReview = !!(currentUser && items.some((r) => r.raterId === currentUser.uid));

    if (dom.ratingCount) {
      dom.ratingCount.textContent = bothSubmitted
        ? `${count} rating${count === 1 ? "" : "s"}`
        : "Reviews pending";
    }
    if (dom.ratingList) {
      dom.ratingList.innerHTML = bothSubmitted
        ? items
            .map((r) => {
              const stars = "★".repeat(r.rating || 0);
              const text = r.review ? ` • ${r.review}` : "";
              return `<li>${stars} ${r.raterRole || "Reviewer"}${text}</li>`;
            })
            .join("")
        : "<li>Reviews will appear after both parties submit.</li>";
    }

    // Aggregate ratings by target.
    const byTarget = {};
    items.forEach((r) => {
      if (!r.targetId) return;
      if (!byTarget[r.targetId]) byTarget[r.targetId] = { total: 0, count: 0 };
      byTarget[r.targetId].total += Number(r.rating || 0);
      byTarget[r.targetId].count += 1;
    });

    // Show seller rating next to seller name.
    if (bothSubmitted && dom.sellerRating && lot.ownerId && byTarget[lot.ownerId]) {
      const avg = byTarget[lot.ownerId].total / byTarget[lot.ownerId].count;
      dom.sellerRating.textContent = `(${avg.toFixed(1)}★ • ${byTarget[lot.ownerId].count})`;
    } else if (dom.sellerRating) {
      dom.sellerRating.textContent = "";
    }

    // Render bid history with bidder ratings only after both submitted.
    renderBidHistory(lot, bothSubmitted ? byTarget : {});

    // Show rating form for winner or seller after auction ends.
    const winningBid = getWinningBid(lot);
    const isWinner = !!(currentUser && winningBid && winningBid.bidderId === currentUser.uid);
    const isSeller = !!(currentUser && lot.ownerId && currentUser.uid === lot.ownerId);
    const ended = !!(lot.endTime && lot.endTime <= Date.now());
    if (dom.ratingForm && ended && (isWinner || isSeller)) {
      dom.ratingForm.classList.remove("is-hidden");
      if (dom.ratingRole) {
        dom.ratingRole.textContent = isSeller ? "Rate the Buyer (1-5)" : "Rate the Seller (1-5)";
      }
      if (dom.ratingStars) {
        dom.ratingStars.querySelectorAll("[data-star]").forEach((btn) => {
          btn.disabled = hasUserReview;
        });
      }
      if (dom.ratingReview) dom.ratingReview.disabled = hasUserReview;
      const submitButton = dom.ratingForm.querySelector("button[type=\"submit\"]");
      if (submitButton) submitButton.disabled = hasUserReview;
      if (hasUserReview && dom.ratingMessage) {
        dom.ratingMessage.textContent = "Review submitted. Thank you.";
      }
    } else if (dom.ratingForm) {
      dom.ratingForm.classList.add("is-hidden");
    }
  } catch (error) {
    if (dom.ratingMessage) dom.ratingMessage.textContent = error.message || "Unable to load ratings.";
  }
}

function renderBidHistory(lot, ratingMap) {
  if (!dom.bidHistory || !lot) return;
  dom.bidHistory.innerHTML = lot.bids
    .slice()
    .sort((a, b) => b.time - a.time)
    .map((bid) => {
      const bidTime = new Date(bid.time).toLocaleString();
      const rating = ratingMap[bid.bidderId];
      const ratingText = rating ? ` (${(rating.total / rating.count).toFixed(1)}★ • ${rating.count})` : "";
      const name = bid.bidderId
        ? `<a class="email-seller" href="profile.html?user=${bid.bidderId}">${bid.bidder}</a>`
        : bid.bidder;
      return `<li>${name}${ratingText} • ${formatCurrency(bid.amount)} • ${bidTime}</li>`;
    })
    .join("");
}

async function loadUserRatingSummary(userId) {
  if (!userId || !dom.accountRating) return;
  try {
    const ratingsRef = collection(db, "users", userId, "ratings");
    const snapshot = await getDocs(ratingsRef);
    if (snapshot.empty) {
      dom.accountRating.textContent = "—";
      return;
    }
    let total = 0;
    snapshot.docs.forEach((docSnap) => {
      total += Number(docSnap.data().rating || 0);
    });
    const count = snapshot.docs.length;
    const avg = total / count;
    dom.accountRating.textContent = `${avg.toFixed(1)}★ • ${count}`;
  } catch {
    dom.accountRating.textContent = "—";
  }
}

async function openProfileRatingsModal() {
  if (!dom.profileRatingModal || !dom.profileRatingList) return;
  const userId = currentProfileUserId;
  if (!userId) return;
  try {
    const ratingsRef = collection(db, "users", userId, "ratings");
    const ratingsQuery = query(ratingsRef, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(ratingsQuery);
    if (snapshot.empty) {
      if (dom.profileRatingSummary) dom.profileRatingSummary.textContent = "No reviews yet.";
      dom.profileRatingList.innerHTML = "";
    } else {
      const items = snapshot.docs.map((docSnap) => docSnap.data());
      if (dom.profileRatingSummary) {
        dom.profileRatingSummary.textContent = `${items.length} review${items.length === 1 ? "" : "s"}`;
      }
      dom.profileRatingList.innerHTML = items
        .map((r) => {
          const stars = "★".repeat(Number(r.rating || 0));
          const text = r.review ? ` • ${r.review}` : "";
          const time = r.createdAt?.toDate ? ` • ${r.createdAt.toDate().toLocaleString()}` : "";
          return `<li>${stars} ${r.raterRole || "Reviewer"}${text}${time}</li>`;
        })
        .join("");
    }
    dom.profileRatingModal.classList.remove("is-hidden");
  } catch (error) {
    if (dom.profileRatingSummary) dom.profileRatingSummary.textContent = error.message || "Unable to load reviews.";
    dom.profileRatingList.innerHTML = "";
    dom.profileRatingModal.classList.remove("is-hidden");
  }
}

function loadUserProfile(viewUserId, authUser) {
  if (!viewUserId) return;
  currentProfileUserId = viewUserId;
  if (profileListenerUserId === viewUserId) return;
  profileListenerUserId = viewUserId;
  if (dom.accountSections && dom.accountSections.length > 0) {
    dom.accountSections.forEach((section) => {
      section.classList.remove("is-hidden");
    });
  }

  const userRef = doc(db, "users", viewUserId);
  onSnapshot(
    userRef,
    (snapshot) => {
      const data = snapshot.exists() ? snapshot.data() : {};
      const authEmail = authUser?.email || "";
      const profileEmail = data.email || "";
      if (authUser && authUser.uid === viewUserId && authEmail && profileEmail !== authEmail) {
        setDoc(
          doc(db, "users", viewUserId),
          { email: authEmail },
          { merge: true }
        ).catch(() => {});
      }
      profileCache.displayName = data.displayName || authUser?.displayName || "";
      profileCache.city = data.city || data.neighborhood || "";
      profileCache.phone = data.phone || "";
      profileCache.bio = data.bio || "";
      profileCache.paymentMethods = Array.isArray(data.paymentMethods) ? data.paymentMethods : [];
      profileCache.email = profileEmail || authEmail || "";
      const createdAtValue = data.createdAt?.toDate ? data.createdAt.toDate() : null;
      const createdDate = createdAtValue
        ? `${createdAtValue.getMonth() + 1}/${createdAtValue.getDate()}/${String(createdAtValue.getFullYear()).slice(-2)}`
        : "—";

      if (dom.profileDisplayName) dom.profileDisplayName.value = profileCache.displayName;
      if (dom.profileCity) dom.profileCity.value = profileCache.city;
      if (dom.profilePhone) dom.profilePhone.value = profileCache.phone;
      if (dom.profileBio) dom.profileBio.value = profileCache.bio;
      if (dom.paymentMethods) {
        dom.paymentMethods.querySelectorAll("[data-payment-method]").forEach((input) => {
          input.checked = profileCache.paymentMethods.includes(input.value);
        });
      }
      if (dom.accountName) dom.accountName.textContent = profileCache.displayName || "Local User";
      if (dom.accountCreated) dom.accountCreated.textContent = `Member since: ${createdDate}`;
      if (dom.accountEmail) dom.accountEmail.textContent = data.email || authUser?.email || "—";
      if (dom.accountBio) dom.accountBio.textContent = profileCache.bio || "—";
      updateProfileEditorVisibility(authUser, profileCache.email);
      if (dom.accountPayments) {
        dom.accountPayments.textContent = profileCache.paymentMethods.length
          ? profileCache.paymentMethods.join(", ")
          : "—";
      }

      if (dom.accountPhoto) {
        if (data.avatarUrl) {
          currentAvatarUrl = data.avatarUrl;
          dom.accountPhoto.src = data.avatarUrl;
        } else if (authUser?.photoURL) {
          currentAvatarUrl = "";
          dom.accountPhoto.src = authUser.photoURL;
        } else {
          currentAvatarUrl = "";
          dom.accountPhoto.removeAttribute("src");
        }
      }

      loadUserRatingSummary(viewUserId);
      loadAccountTables(viewUserId);
    },
    (error) => {
      if (dom.profileMessage) {
        dom.profileMessage.textContent = error.message || "Unable to load profile.";
      }
    }
  );
}

// Subscribe to live auction updates for timer and current bid.
function subscribeAuctionUpdates(lotId) {
  if (!dom.detailRoot || !lotId) return;
  const auctionRef = doc(db, "auctions", lotId);
  onSnapshot(auctionRef, (snap) => {
    if (!snap.exists()) return;
    const data = snap.data();
    if (!currentLot) return;
    currentLot.currentBid = data.currentBid || currentLot.currentBid;
    currentLot.currentBidderId = data.currentBidderId || currentLot.currentBidderId;
    currentLot.currentBidderName = data.currentBidderName || currentLot.currentBidderName;
    currentLot.bids = Array.isArray(data.bids) ? data.bids : currentLot.bids;
    currentLot.maxBids = Array.isArray(data.maxBids) ? data.maxBids : currentLot.maxBids;
    currentLot.endTime = data.endTime || null;
    currentLot.flashDurationMinutes = data.flashDurationMinutes || currentLot.flashDurationMinutes || 0;

    const winningBid = getWinningBid(currentLot);
    const currentLeader = currentLot.currentBidderName || winningBid?.bidder || "";
    const winnerName = currentLeader ? ` - ${currentLeader}` : "";
    if (dom.currentBid) dom.currentBid.textContent = `${formatCurrency(currentLot.currentBid)}${winnerName}`;
    updateBidInputRules(currentLot.currentBid);
    if (dom.bidCount) dom.bidCount.textContent = `${currentLot.bids.length} bids`;
    if (dom.bidHistory) {
      dom.bidHistory.innerHTML = currentLot.bids
        .slice()
        .sort((a, b) => b.time - a.time)
        .map((bid) => {
          const bidTime = new Date(bid.time).toLocaleString();
          return `<li>${bid.bidder} • ${formatCurrency(bid.amount)} • ${bidTime}</li>`;
        })
        .join("");
    }
    updateUserMaxNote(currentLot);
  });
}

// Determine the winning bidder based on the highest bid amount.
function getWinningBid(lot) {
  if (!lot || !Array.isArray(lot.bids) || lot.bids.length === 0) return null;
  return lot.bids.reduce((best, bid) => (bid.amount > best.amount ? bid : best), lot.bids[0]);
}

// Show modal when auction ends.
function showAuctionEndModal(lot) {
  if (!dom.auctionModal || !dom.modalTitle || !dom.modalMessage) return;
  modalShown = true;

  const winningBid = getWinningBid(lot);
  const isWinner = !!(currentUser && winningBid && winningBid.bidderId === currentUser.uid);
  const isSeller = !!(currentUser && lot.ownerId && currentUser.uid === lot.ownerId);

  if (isSeller) {
    dom.modalTitle.textContent = "Auction Finished";
    if (winningBid) {
      dom.modalMessage.innerHTML =
        `Winning bidder: <strong>${winningBid.bidder || "Bidder"}</strong><br />` +
        "Please coordinate pickup and payment with the winning bidder.";
      if (dom.auctionModal) {
        const gif = dom.auctionModal.querySelector(".modal-gif");
        if (gif) gif.classList.remove("is-hidden");
      }
    } else {
      dom.modalTitle.textContent = "Auction Completed";
      dom.modalMessage.textContent = "This auction ended with no bids. Thank you for listing with Eastern Shore Auction House.";
      if (dom.auctionModal) {
        const gif = dom.auctionModal.querySelector(".modal-gif");
        if (gif) gif.classList.add("is-hidden");
      }
    }
  } else if (isWinner) {
    dom.modalTitle.textContent = "Congratulations! You Won!";
    dom.modalMessage.textContent =
      "Please coordinate with the seller on pickup and payment. Thanks for using Eastern Shore Auctions.";
    if (dom.auctionModal) {
      const gif = dom.auctionModal.querySelector(".modal-gif");
      if (gif) gif.classList.remove("is-hidden");
    }
  } else {
    if (winningBid) {
      dom.modalTitle.textContent = "Auction Finished";
      dom.modalMessage.textContent = "This auction has ended. Thanks for participating.";
      if (dom.auctionModal) {
        const gif = dom.auctionModal.querySelector(".modal-gif");
        if (gif) gif.classList.remove("is-hidden");
      }
    } else {
      dom.modalTitle.textContent = "Auction Completed";
      dom.modalMessage.textContent = "This auction ended with no bids. Thanks for checking in.";
      if (dom.auctionModal) {
        const gif = dom.auctionModal.querySelector(".modal-gif");
        if (gif) gif.classList.add("is-hidden");
      }
    }
  }

  dom.auctionModal.classList.remove("is-hidden");
}

// Resolve seller profile name from Firestore if missing on the auction doc.
async function hydrateSellerProfile(lot) {
  if (!lot || !lot.ownerId || lot.ownerName) return;
  try {
    const snapshot = await getDoc(doc(db, "users", lot.ownerId));
    if (!snapshot.exists()) return;
    const data = snapshot.data();
    lot.ownerName = data.displayName || data.email || lot.ownerEmail || "Local Seller";
    if (dom.sellerName) dom.sellerName.textContent = lot.ownerName;
    if (dom.emailSeller && (data.email || lot.ownerEmail)) {
      dom.emailSeller.href = `mailto:${data.email || lot.ownerEmail}`;
    }
  } catch {
    // Ignore seller lookup errors.
  }
}

// Simple image carousel controls.
function setupImageCarousel(lot) {
  if (!dom.detailImage || !dom.detailPrev || !dom.detailNext || !lot) return;
  const images = Array.isArray(lot.images) ? lot.images : [];
  let index = 0;

  const updateImage = () => {
    dom.detailImage.src = images[index];
    dom.detailImage.alt = `${lot.title} (${index + 1} of ${images.length})`;
  };

  if (images.length <= 1) {
    dom.detailPrev.classList.add("is-hidden");
    dom.detailNext.classList.add("is-hidden");
    return;
  }

  dom.detailPrev.classList.remove("is-hidden");
  dom.detailNext.classList.remove("is-hidden");

  dom.detailPrev.addEventListener("click", () => {
    index = (index - 1 + images.length) % images.length;
    updateImage();
  });

  dom.detailNext.addEventListener("click", () => {
    index = (index + 1) % images.length;
    updateImage();
  });
}

// Update countdowns on cards and detail page every minute.
function startCountdownTimers() {
  // Update card timers if present.
  if (dom.auctionGrid) {
    setInterval(() => {
      const cards = dom.auctionGrid.querySelectorAll(".auction-card");
      cards.forEach((card) => {
        const link = card.getAttribute("href") || "";
        const params = new URLSearchParams(link.split("?")[1] || "");
        const lotId = params.get("lotId");
        const lotNumber = params.get("lot") ? Number(params.get("lot")) : null;
        const lot = lotNumber
          ? lots.find((item) => item.lotNumber === lotNumber)
          : lots.find((item) => item.id === lotId);
        const timeNode = card.querySelector("[data-time-remaining]");
        const timeLabelNode = card.querySelector("[data-time-label]");
        const timeRow = card.querySelector("[data-time-row]");
        if (lot && timeNode) {
          if (lot.flashDurationMinutes && lot.flashStartAt) {
            if (lot.endTime) {
              if (timeLabelNode) {
                timeLabelNode.textContent = "Live";
                timeLabelNode.classList.add("live-badge");
              }
              timeNode.textContent = "";
              timeNode.classList.add("live-badge");
            } else {
              const diff = lot.flashStartAt - Date.now();
              timeNode.textContent = formatDurationDHMS(Math.abs(diff));
              timeNode.classList.remove("live-badge");
              if (timeLabelNode) {
                timeLabelNode.textContent =
                  diff < 0 ? "Past Estimated Start Time" : "Estimated Start Time";
                timeLabelNode.classList.remove("live-badge");
              }
            }
          } else {
            const timeRemaining = formatTimeRemaining(lot.endTime ? lot.endTime - Date.now() : null);
            timeNode.textContent =
              timeRemaining === "Ended"
                ? "Ended"
                : timeRemaining === "Not started"
                  ? "Not started"
                  : timeRemaining;
            timeNode.classList.remove("live-badge");
            if (timeRemaining === "Ended") {
              markAuctionEnded(lot);
            }
          }
        }
      });
    }, 1000);
  }

  // Update detail timer every minute if present.
  if (dom.timeRemaining && dom.detailRoot) {
    setInterval(() => {
      const lot = currentLot;
      if (lot) {
        if (lot.flashDurationMinutes && !lot.endTime) {
          // Flash auction not started: count down to estimated start, then count up after.
          if (dom.timeRemaining) dom.timeRemaining.classList.add("flash");
          if (lot.flashStartAt) {
            const diff = lot.flashStartAt - Date.now();
            const label = diff >= 0 ? "Until Estimated Start" : "Past Start Time";
            const clock = formatDurationDHMS(Math.abs(diff));
            dom.timeRemaining.textContent = `${label}: ${clock}`;
          } else {
            dom.timeRemaining.textContent = "Until Estimated Start: --:--";
          }
        } else {
          if (dom.timeRemaining) dom.timeRemaining.classList.remove("flash");
          const remainingMs = lot.endTime ? lot.endTime - Date.now() : null;
          dom.timeRemaining.textContent = formatTimeRemaining(remainingMs);
          if (!modalShown && lot.endTime && lot.endTime <= Date.now()) {
            markAuctionEnded(lot);
            showAuctionEndModal(lot);
          }
        }
      }
    }, 1000);
  }
}

// Persist auction end status once.
async function markAuctionEnded(lot) {
  if (!lot || lot.status === "ended" || endedUpdates.has(lot.id)) return;
  if (lot.endTime > Date.now()) return;
  endedUpdates.add(lot.id);
  lot.status = "ended";
  try {
    await updateDoc(doc(db, "auctions", lot.id), { status: "ended" });
  } catch {
    // Ignore end-status update errors.
  }
}

// Handle bid submission on the detail page (frontend only).
function setupBidForm(lot) {
  if (!dom.bidForm || !dom.bidInput || !lot) return;

  dom.bidForm.addEventListener("submit", (event) => {
    event.preventDefault();

    // Require sign-in before allowing bids.
    if (!currentUser) {
      dom.statusMessage.textContent = "Please sign in to place a bid.";
      return;
    }

    // Parse and validate max bid amount.
    const rawValue = dom.bidInput.value.trim();
    const bidValue = parseFloat(rawValue);
    if (!Number.isFinite(bidValue)) {
      dom.statusMessage.textContent = "Please enter a valid number.";
      return;
    }
    if (bidValue <= 0) {
      dom.statusMessage.textContent = "Bid must be greater than zero.";
      return;
    }

    const roundedTwo = Math.round(bidValue * 100) / 100;
    if (roundedTwo !== bidValue) {
      dom.statusMessage.textContent = "Bids can have at most two decimal places.";
      return;
    }

    if (lot.currentBid >= 20 && !Number.isInteger(bidValue)) {
      dom.statusMessage.textContent = "Only whole-dollar bids are accepted at $20.00 and above.";
      return;
    }

    const increment = lot.currentBid < 20 ? 0.01 : 1;
    const minRequired = Math.round((lot.currentBid + increment) * 100) / 100;
    if (bidValue < minRequired) {
      dom.statusMessage.textContent = `Minimum bid is ${formatCurrency(minRequired)}.`;
      return;
    }

    if (Date.now() > lot.endTime) {
      dom.statusMessage.textContent = "This auction has ended.";
      return;
    }

    // Open confirmation modal.
    pendingBid = { lot, maxBid: bidValue };
    if (dom.bidModal && dom.bidModalMessage) {
      dom.bidModalMessage.textContent = `Confirm your max bid of ${formatCurrency(bidValue)}?`;
      dom.bidModal.classList.remove("is-hidden");
    }
  });
}

// Apply proxy bidding logic with $1 increments.
async function applyMaxBid(lot, maxBid) {
  const bidderName =
    currentUser.displayName ||
    currentUser.email ||
    dom.accountName?.textContent ||
    "Local Bidder";
  const now = Date.now();

  if (!Array.isArray(lot.maxBids)) lot.maxBids = [];

  const existingIndex = lot.maxBids.findIndex((b) => b.bidderId === currentUser.uid);
  const maxBidEntry = {
    bidderId: currentUser.uid,
    bidder: bidderName,
    bidderEmail: currentUser.email || "",
    maxBid,
    time: now
  };

  if (existingIndex >= 0) {
    lot.maxBids[existingIndex] = maxBidEntry;
  } else {
    lot.maxBids.push(maxBidEntry);
  }

  const sorted = [...lot.maxBids].sort((a, b) => b.maxBid - a.maxBid || a.time - b.time);
  const top = sorted[0];
  const second = sorted[1] || null;

  const startingBid = lot.startingBid || 0;
  let newCurrentBid = lot.currentBid || startingBid;
  let newCurrentBidderId = lot.currentBidderId || "";
  let newCurrentBidderName = lot.currentBidderName || "";
  const baseBid = lot.currentBid || startingBid;
  const increment = baseBid < 20 ? 0.01 : 1;

  if (top) {
    if (!second) {
      // First max bid should advance by $1 (up to the max bid).
      newCurrentBid = Math.min(top.maxBid, Math.max(startingBid, baseBid + increment));
      newCurrentBidderId = top.bidderId;
      newCurrentBidderName = top.bidder;
    } else {
      const target = Math.max(baseBid + increment, second.maxBid + increment);
      newCurrentBid = Math.min(top.maxBid, Math.max(startingBid, target));
      newCurrentBidderId = top.bidderId;
      newCurrentBidderName = top.bidder;
    }
  }

  newCurrentBid = Math.round(newCurrentBid * 100) / 100;

  // If a bid arrives with 30 seconds or less remaining, extend to 30 seconds.
  const remainingMs = lot.endTime - now;
  if (remainingMs <= 30000) {
    lot.endTime = now + 30000;
  }

  // Add a bid entry when the visible current bid changes.
  if (newCurrentBid !== lot.currentBid || newCurrentBidderId !== lot.currentBidderId) {
    lot.bids.push({
      amount: newCurrentBid,
      bidder: newCurrentBidderName || bidderName,
      bidderId: newCurrentBidderId || currentUser.uid,
      bidderEmail: currentUser.email || "",
      time: now
    });
  }

  lot.currentBid = newCurrentBid;
  lot.currentBidderId = newCurrentBidderId;
  lot.currentBidderName = newCurrentBidderName;

  await updateDoc(doc(db, "auctions", lot.id), {
    currentBid: lot.currentBid,
    currentBidderId: lot.currentBidderId,
    currentBidderName: lot.currentBidderName,
    maxBids: lot.maxBids,
    bids: lot.bids,
    endTime: lot.endTime
  });

  // Update UI.
  const winnerName = lot.currentBidderName ? ` - ${lot.currentBidderName}` : "";
  dom.currentBid.textContent = `${formatCurrency(lot.currentBid)}${winnerName}`;
  dom.bidCount.textContent = `${lot.bids.length} bids`;
  dom.bidHistory.innerHTML = lot.bids
    .slice()
    .sort((a, b) => b.time - a.time)
    .map((bid) => {
      const bidTime = new Date(bid.time).toLocaleString();
      return `<li>${bid.bidder} • ${formatCurrency(bid.amount)} • ${bidTime}</li>`;
    })
    .join("");
  updateUserMaxNote(lot);
}

function updateUserMaxNote(lot) {
  if (!dom.userMaxNote || !currentUser || !Array.isArray(lot.maxBids)) {
    if (dom.userMaxNote) dom.userMaxNote.textContent = "";
    return;
  }
  const myMax = lot.maxBids.find(
    (b) => b.bidderId === currentUser.uid || (b.bidderEmail && b.bidderEmail === currentUser.email)
  );
  if (myMax && lot.currentBid < myMax.maxBid) {
    dom.userMaxNote.textContent = `Your max bid: ${formatCurrency(myMax.maxBid)}`;
  } else {
    dom.userMaxNote.textContent = "";
  }
}

// Track live viewer presence for the auction detail page.
function setupViewerPresence(lotId) {
  if (!dom.viewerCount || !lotId || viewerListenerSet) return;
  viewerListenerSet = true;

  const viewerId =
    (currentUser && currentUser.uid) ||
    localStorage.getItem("viewerId") ||
    `guest_${Math.random().toString(36).slice(2)}`;
  if (!currentUser) localStorage.setItem("viewerId", viewerId);

  const presenceRef = doc(db, "auctions", lotId, "presence", viewerId);
  const updatePresence = async () => {
    try {
      await setDoc(presenceRef, { lastSeen: serverTimestamp() }, { merge: true });
    } catch {
      // Ignore presence update errors.
    }
  };
  updatePresence();
  setInterval(updatePresence, 15000);

  const presenceCol = collection(db, "auctions", lotId, "presence");
  onSnapshot(presenceCol, (snap) => {
    const now = Date.now();
    let count = 0;
    snap.docs.forEach((d) => {
      const data = d.data();
      const ts = data.lastSeen?.toMillis ? data.lastSeen.toMillis() : 0;
      if (now - ts <= 30000) count += 1;
    });
    dom.viewerCount.textContent = String(count);
  });
}

// Refresh viewers when a flash auction starts (endTime transitions from null to value).
function setupAuctionStartListener(lotId, initialEndTime) {
  if (!dom.detailRoot || !lotId || auctionStartListenerSet) return;
  auctionStartListenerSet = true;
  let lastEndTime = initialEndTime || null;
  const auctionRef = doc(db, "auctions", lotId);
  onSnapshot(auctionRef, (snap) => {
    if (!snap.exists()) return;
    const data = snap.data();
    const newEndTime = data.endTime || null;
    if (!lastEndTime && newEndTime) {
      window.location.reload();
      return;
    }
    lastEndTime = newEndTime;
  });
}

// Load chat messages for an auction.
function loadChatMessages(lotId) {
  if (!dom.chatList || !lotId) return;
  if (chatUnsubscribe) {
    chatUnsubscribe();
    chatUnsubscribe = null;
  }
  try {
    const messagesRef = collection(db, "auctions", lotId, "messages");
    const messagesQuery = query(messagesRef, orderBy("createdAt", "asc"));
    chatUnsubscribe = onSnapshot(
      messagesQuery,
      (snapshot) => {
        if (snapshot.empty) {
          dom.chatList.innerHTML = "<li>No questions yet.</li>";
          return;
        }
        const items = snapshot.docs.map((docSnap) => docSnap.data());
        dom.chatList.innerHTML = items
          .map((msg) => {
            const time = msg.createdAt?.toDate ? msg.createdAt.toDate().toLocaleString() : "Just now";
            return `<li><strong>${msg.senderName || "Neighbor"}</strong> • ${time}<br />${msg.text}</li>`;
          })
          .join("");
      },
      (error) => {
        if (dom.chatStatus) dom.chatStatus.textContent = error.message || "Unable to load chat.";
      }
    );
  } catch (error) {
    if (dom.chatStatus) dom.chatStatus.textContent = error.message || "Unable to load chat.";
  }
}

// Initialize Firebase Auth UI for sign-in and account creation.
function setupAuth() {
  if (!dom.authStatus || !dom.authEmail || !dom.authPassword) return;

  // Ensure a Firestore user profile exists on sign-in.
  async function ensureUserProfile(user) {
    if (!user) return;
    try {
        await setDoc(
          doc(db, "users", user.uid),
          {
            uid: user.uid,
            email: user.email || "",
            displayName: user.displayName || "Local User",
            photoURL: user.photoURL || "",
            provider: user.providerData?.[0]?.providerId || "password",
            createdAt: serverTimestamp()
          },
          { merge: true }
        );
    } catch (error) {
      // Firestore failures shouldn't block auth UX.
      if (dom.authMessage) {
        dom.authMessage.textContent = "Signed in, but profile sync failed.";
      }
    }
  }

  // Update UI on auth state changes.
  onAuthStateChanged(auth, (user) => {
    currentUser = user || null;
    if (user) {
      ensureUserProfile(user);
      dom.authStatus.textContent = `Signed in as ${user.email || "Local User"}`;
      dom.authMessage.textContent = "You're signed in and ready to bid.";
      if (dom.accountLink) dom.accountLink.classList.remove("is-hidden");
      // Reduce auth UI to sign-out only after sign-in (all pages).
      if (dom.authCard) {
        dom.authFields.classList.add("is-hidden");
        if (dom.authActions) {
          dom.authSignIn.classList.add("is-hidden");
          dom.authSignUp.classList.add("is-hidden");
          if (dom.authGoogle) dom.authGoogle.classList.add("is-hidden");
          if (dom.postAuction) dom.postAuction.classList.remove("is-hidden");
        }
      }
      dom.authSignOut.disabled = false;

      // Update account page summary fields if present.
      if (dom.accountName) {
        dom.accountName.textContent = user.displayName || "Local User";
      }
      if (dom.accountEmail) {
        dom.accountEmail.textContent = user.email || "—";
      }
      if (dom.accountBio) {
        dom.accountBio.textContent = "—";
      }
      if (dom.accountPhoto) {
        if (user.photoURL) {
          dom.accountPhoto.src = user.photoURL;
        } else {
          dom.accountPhoto.removeAttribute("src");
        }
      }

      // Live sync profile fields (current user or public view).
      const viewUserId = dom.accountPage ? user.uid : getUserIdFromUrl() || user.uid;
      updateProfileEditorVisibility(user, profileCache.email);
      loadUserProfile(viewUserId, user);

    } else {
      dom.authStatus.textContent = "Not signed in";
      dom.authMessage.textContent = "Sign in to access your account.";
      if (dom.accountLink) dom.accountLink.classList.add("is-hidden");
      if (dom.authCard) {
        dom.authFields.classList.remove("is-hidden");
        if (dom.authActions) {
          dom.authSignIn.classList.remove("is-hidden");
          dom.authSignUp.classList.remove("is-hidden");
          if (dom.authGoogle) dom.authGoogle.classList.remove("is-hidden");
          if (dom.postAuction) dom.postAuction.classList.add("is-hidden");
        }
      }
      dom.authSignOut.disabled = true;

      if (dom.accountName) dom.accountName.textContent = "Not signed in";
      if (dom.accountEmail) dom.accountEmail.textContent = "—";
      if (dom.accountBio) dom.accountBio.textContent = "—";
      if (dom.accountPhoto) dom.accountPhoto.removeAttribute("src");

      if (dom.profileDisplayName) dom.profileDisplayName.value = "";
      if (dom.profileCity) dom.profileCity.value = "";
      if (dom.profilePhone) dom.profilePhone.value = "";
      if (dom.profileBio) dom.profileBio.value = "";
      profileCache.displayName = "";
      profileCache.city = "";
      profileCache.phone = "";
      profileCache.bio = "";
      profileCache.paymentMethods = [];
      profileCache.email = "";
      if (dom.paymentMethods) {
        dom.paymentMethods.querySelectorAll("[data-payment-method]").forEach((input) => {
          input.checked = false;
        });
      }
      currentAvatarUrl = "";

      if (dom.wonBody) {
        dom.wonBody.innerHTML = "<tr><td colspan=\"3\">No wins yet.</td></tr>";
      }
      if (dom.soldBody) {
        dom.soldBody.innerHTML = "<tr><td colspan=\"3\">No sales yet.</td></tr>";
      }
    }

    // Account page: show profile sections when viewing a profile (self or public).
    if (dom.accountSections && dom.accountSections.length > 0) {
      const viewUserId = getUserIdFromUrl() || (currentUser ? currentUser.uid : "");
      dom.accountSections.forEach((section) => {
        if (viewUserId) {
          section.classList.remove("is-hidden");
        }
      });
    }

    // Auction page: hide bid form unless signed in.
    if (dom.bidFormRoot) {
      if (currentUser) {
        dom.bidFormRoot.classList.remove("is-hidden");
      } else {
        dom.bidFormRoot.classList.add("is-hidden");
      }
    }

    // Reveal auth UI once state is known.
    if (dom.authCard) {
      dom.authCard.classList.remove("is-hidden");
    }

    // Public profile view when not signed in.
    if (!currentUser) {
      const viewUserId = dom.accountPage ? "" : getUserIdFromUrl();
      if (viewUserId) {
        updateProfileEditorVisibility(null, profileCache.email);
        loadUserProfile(viewUserId, null);
      }
    }

    // Update max bid note on auction detail when auth changes.
    if (dom.detailRoot) {
      const lotId = getLotIdFromUrl();
      const lot = lots.find((item) => item.id === lotId);
      if (lot) updateUserMaxNote(lot);
    }
  });

  // Sign in handler.
  if (dom.authSignIn) {
    dom.authSignIn.addEventListener("click", async () => {
      const email = dom.authEmail.value.trim();
      const password = dom.authPassword.value.trim();
      if (!email || !password) {
        dom.authMessage.textContent = "Enter an email and password to sign in.";
        return;
      }
      try {
        await signInWithEmailAndPassword(auth, email, password);
        dom.authMessage.textContent = "Signed in successfully.";
      } catch (error) {
        dom.authMessage.textContent = error.message || "Unable to sign in.";
      }
    });
  }

  // Create account handler.
  if (dom.authSignUp) {
    dom.authSignUp.addEventListener("click", async () => {
      const email = dom.authEmail.value.trim();
      const password = dom.authPassword.value.trim();
      if (!email || !password) {
        dom.authMessage.textContent = "Enter an email and password to create an account.";
        return;
      }
      try {
        await createUserWithEmailAndPassword(auth, email, password);
        dom.authMessage.textContent = "Account created. You're now signed in.";
      } catch (error) {
        dom.authMessage.textContent = error.message || "Unable to create account.";
      }
    });
  }

  // Sign out handler.
  if (dom.authSignOut) {
    dom.authSignOut.addEventListener("click", async () => {
      try {
        await signOut(auth);
        dom.authMessage.textContent = "Signed out.";
      } catch (error) {
        dom.authMessage.textContent = error.message || "Unable to sign out.";
      }
    });
  }

  // Google sign-in handler (popup).
  if (dom.authGoogle) {
    dom.authGoogle.addEventListener("click", async () => {
      try {
        const provider = new GoogleAuthProvider();
        await signInWithPopup(auth, provider);
        dom.authMessage.textContent = "Signed in with Google.";
      } catch (error) {
        dom.authMessage.textContent = error.message || "Google sign-in failed.";
      }
    });
  }

  // Post auction button handler (routes to account page for now).
  if (dom.postAuction) {
    dom.postAuction.addEventListener("click", () => {
      window.location.href = "post-auction.html";
    });
  }

  // Post auction form handler.
  if (dom.postForm) {
    dom.postForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!currentUser) {
        if (dom.postMessage) dom.postMessage.textContent = "Please sign in to post an auction.";
        return;
      }

      const title = dom.postTitle?.value.trim() || "";
      const description = dom.postDescription?.value.trim() || "";
      const city = dom.postCity?.value || "Daphne";
      const startingBid = Number(dom.postStartingBid?.value || 0);
      const flashStartAtValue = dom.postFlashStart?.value
        ? new Date(dom.postFlashStart.value).getTime()
        : null;

      if (!title || !description || !startingBid) {
        if (dom.postMessage) dom.postMessage.textContent = "Please complete all required fields.";
        return;
      }

      if (!flashMinutes) {
        if (dom.postMessage) dom.postMessage.textContent = "Please choose an auction time.";
        return;
      }
      const endTimeMs = Date.now() + flashMinutes * 60 * 1000;

      // Upload up to 3 images to Storage.
      const imageUrls = [];
      const files = dom.postImages?.files ? Array.from(dom.postImages.files).slice(0, 3) : [];
      if (files.length > 0 && dom.postUploadStatus) {
        dom.postUploadStatus.textContent = "Uploading images...";
      }

      try {
        for (let i = 0; i < files.length; i += 1) {
          const file = files[i];
          const storageRef = ref(storage, `auctions/${currentUser.uid}/${Date.now()}-${file.name}`);
          const uploadTask = uploadBytesResumable(storageRef, file);
          const url = await new Promise((resolve, reject) => {
            uploadTask.on(
              "state_changed",
              (snapshot) => {
                const progress = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
                if (dom.postUploadStatus) {
                  dom.postUploadStatus.textContent = `Uploading ${i + 1}/${files.length}... ${progress}%`;
                }
              },
              (error) => reject(error),
              async () => {
                const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
                resolve(downloadUrl);
              }
            );
          });
          imageUrls.push(url);
        }

        const counterRef = doc(db, "counters", "lotNumbers");
        const lotNumber = await runTransaction(db, async (tx) => {
          const snap = await tx.get(counterRef);
          const last = snap.exists() ? snap.data().lastLotNumber || 1000 : 1000;
          const next = last + 1;
          tx.set(counterRef, { lastLotNumber: next }, { merge: true });
          return next;
        });

        await addDoc(collection(db, "auctions"), {
          title,
          description,
          city,
          lotNumber,
          startingBid,
          currentBid: startingBid,
          currentBidderId: "",
          currentBidderName: "",
          maxBids: [],
          bids: [],
          endTime: null,
          flashDurationMinutes: flashMinutes || 0,
          flashStartAt: flashStartAtValue,
          images: imageUrls,
          ownerId: currentUser.uid,
          ownerName: currentUser.displayName || "",
          ownerEmail: currentUser.email || "",
          createdAt: serverTimestamp(),
          status: "active"
        });

        if (dom.postMessage) dom.postMessage.textContent = "Auction posted successfully.";
        if (dom.postUploadStatus) dom.postUploadStatus.textContent = "";
        dom.postForm.reset();
        flashMinutes = 0;
      } catch (error) {
        if (dom.postMessage) dom.postMessage.textContent = error.message || "Unable to post auction.";
        if (dom.postUploadStatus) dom.postUploadStatus.textContent = "";
      }
    });
  }

  // Quick time buttons for post-auction form.
  if (dom.flashButtons && dom.flashButtons.length > 0) {
    dom.flashButtons.forEach((button) => {
      button.addEventListener("click", () => {
        dom.flashButtons.forEach((btn) => btn.classList.remove("is-active"));
        button.classList.add("is-active");
        flashMinutes = Number(button.getAttribute("data-flash-minutes") || 0);
      });
    });
  }

  // Chat form handler (auction detail page).
  if (dom.chatForm) {
    dom.chatForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!currentUser) {
        if (dom.chatStatus) dom.chatStatus.textContent = "Sign in to post a question.";
        return;
      }
      const text = dom.chatInput?.value.trim() || "";
      if (!text) return;
      try {
        const lotId = getLotIdFromUrl() || currentLot?.id;
        if (!lotId) {
          if (dom.chatStatus) dom.chatStatus.textContent = "Unable to find this auction.";
          return;
        }
        await addDoc(collection(db, "auctions", lotId, "messages"), {
          text,
          senderId: currentUser.uid,
          senderName: currentUser.displayName || currentUser.email || "Neighbor",
          createdAt: serverTimestamp()
        });
        dom.chatInput.value = "";
        if (dom.chatStatus) dom.chatStatus.textContent = "Message sent.";
      } catch (error) {
        if (dom.chatStatus) dom.chatStatus.textContent = error.message || "Unable to send message.";
      }
    });
  }

  // Profile edit handler (account page).
  if (dom.profileForm) {
    dom.profileForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!currentUser) {
        dom.profileMessage.textContent = "Please sign in to update your account.";
        return;
      }

      const displayName = dom.profileDisplayName?.value.trim() || "";
      const city = dom.profileCity?.value.trim() || "";
      const phone = dom.profilePhone?.value.trim() || "";
      const bio = dom.profileBio?.value.trim() || "";
      const paymentMethods = dom.paymentMethods
        ? Array.from(dom.paymentMethods.querySelectorAll("[data-payment-method]:checked")).map(
            (input) => input.value
          )
        : [];

      // Optional avatar upload: store in Firebase Storage and keep a short URL in Firestore.
      let avatarUrl = currentAvatarUrl || "";
      if (dom.profileAvatar && dom.profileAvatar.files && dom.profileAvatar.files[0]) {
        const file = dom.profileAvatar.files[0];
        const storageRef = ref(storage, `avatars/${currentUser.uid}/${file.name}`);
        if (dom.uploadStatus) dom.uploadStatus.textContent = "Uploading avatar...";
        const uploadTask = uploadBytesResumable(storageRef, file);
        avatarUrl = await new Promise((resolve, reject) => {
          uploadTask.on(
            "state_changed",
            (snapshot) => {
              const progress = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
              if (dom.uploadStatus) dom.uploadStatus.textContent = `Uploading avatar... ${progress}%`;
            },
            (error) => reject(error),
            async () => {
              const url = await getDownloadURL(uploadTask.snapshot.ref);
              resolve(url);
            }
          );
        });
      }

      try {
        await setDoc(
          doc(db, "users", currentUser.uid),
          {
            displayName,
            city,
            phone,
            bio,
            avatarUrl: avatarUrl || "",
            photoURL: currentUser.photoURL || "",
            paymentMethods
          },
          { merge: true }
        );

        if (displayName) {
          await updateProfile(currentUser, {
            displayName: displayName || currentUser.displayName || "Local User"
          });
        }

        if (dom.accountName) {
          dom.accountName.textContent = displayName || currentUser.displayName || "Local User";
        }
        if (dom.accountPhoto) {
          if (avatarUrl) {
            dom.accountPhoto.src = avatarUrl;
          } else if (currentUser.photoURL) {
            dom.accountPhoto.src = currentUser.photoURL;
          }
        }
        currentAvatarUrl = avatarUrl || "";
        dom.profileMessage.textContent = "Profile updated.";
        if (dom.uploadStatus) dom.uploadStatus.textContent = "";
        dom.profileAvatar.value = "";
        dom.profileForm.classList.add("is-hidden");
        if (dom.editToggle) dom.editToggle.textContent = "Edit Account";
      } catch (error) {
        dom.profileMessage.textContent = error.message || "Unable to update profile.";
        if (dom.uploadStatus) dom.uploadStatus.textContent = "";
      }
    });
  }

  // Toggle edit form visibility on account page.
  if (dom.editToggle && dom.profileForm) {
    dom.editToggle.addEventListener("click", () => {
      const isHidden = dom.profileForm.classList.contains("is-hidden");
      if (isHidden) {
        fillProfileFormFromCache();
        dom.profileForm.classList.remove("is-hidden");
        dom.editToggle.textContent = "Cancel";
      } else {
        dom.profileForm.classList.add("is-hidden");
        dom.editToggle.textContent = "Edit Profile";
      }
    });
  }

  if (dom.collapseWon && dom.wonWrap) {
    dom.collapseWon.addEventListener("click", () => {
      const isHidden = dom.wonWrap.classList.contains("is-hidden");
      dom.wonWrap.classList.toggle("is-hidden");
      dom.collapseWon.textContent = isHidden ? "Hide" : "Show";
    });
  }

  if (dom.collapseSold && dom.soldWrap) {
    dom.collapseSold.addEventListener("click", () => {
      const isHidden = dom.soldWrap.classList.contains("is-hidden");
      dom.soldWrap.classList.toggle("is-hidden");
      dom.collapseSold.textContent = isHidden ? "Hide" : "Show";
    });
  }

  // Modal close handler.
  if (dom.modalClose && dom.auctionModal) {
    dom.modalClose.addEventListener("click", () => {
      dom.auctionModal.classList.add("is-hidden");
    });
  }

  // Bid confirmation modal handlers.
  if (dom.bidConfirm && dom.bidModal) {
    dom.bidConfirm.addEventListener("click", async () => {
      if (!pendingBid) return;
      try {
        await applyMaxBid(pendingBid.lot, pendingBid.maxBid);
        dom.statusMessage.textContent = "Max bid saved successfully.";
        dom.bidInput.value = "";
      } catch (error) {
        dom.statusMessage.textContent = error.message || "Unable to save bid.";
      } finally {
        pendingBid = null;
        dom.bidModal.classList.add("is-hidden");
      }
    });
  }

  if (dom.bidCancel && dom.bidModal) {
    dom.bidCancel.addEventListener("click", () => {
      pendingBid = null;
      dom.bidModal.classList.add("is-hidden");
    });
  }

  // Start flash auction handler (seller only).
  if (dom.startAuction) {
    dom.startAuction.addEventListener("click", async () => {
      const lot = currentLot;
      if (!lot) {
        if (dom.statusMessage) dom.statusMessage.textContent = "Unable to find this auction.";
        return;
      }
      if (!currentUser || lot.ownerId !== currentUser.uid) {
        if (dom.statusMessage) dom.statusMessage.textContent = "Only the seller can start this auction.";
        return;
      }
      if (!lot.flashDurationMinutes || lot.endTime) return;
      const now = Date.now();
      lot.endTime = now + lot.flashDurationMinutes * 60 * 1000;
      try {
        await updateDoc(doc(db, "auctions", lot.id), {
          endTime: lot.endTime,
          flashStartAt: lot.flashStartAt || now
        });
        dom.startAuction.classList.add("is-hidden");
        window.location.reload();
      } catch (error) {
        dom.statusMessage.textContent = error.message || "Unable to start auction.";
      }
    });
  }

  if (dom.flashSave) {
    dom.flashSave.addEventListener("click", async () => {
      const lotId = currentLotId || getLotIdFromUrl();
      const lot = lotId ? lots.find((item) => item.id === lotId) : null;
      if (!lot || !currentUser || lot.ownerId !== currentUser.uid) return;
      const value = dom.flashStartEdit?.value;
      if (!value) return;
      const ts = new Date(value).getTime();
      if (Number.isNaN(ts)) return;
      try {
        await updateDoc(doc(db, "auctions", lot.id), { flashStartAt: ts });
        lot.flashStartAt = ts;
        if (dom.flashStartLine) {
          dom.flashStartLine.textContent = `Flash start: ${new Date(ts).toLocaleString()}`;
        }
      } catch (error) {
        dom.statusMessage.textContent = error.message || "Unable to update start time.";
      }
    });
  }

  if (dom.flashSellerClose && dom.flashSellerModal) {
    dom.flashSellerClose.addEventListener("click", () => {
      dom.flashSellerModal.classList.add("is-hidden");
    });
  }

  if (dom.accountRating) {
    dom.accountRating.addEventListener("click", () => {
      openProfileRatingsModal();
    });
  }

  if (dom.profileRatingClose && dom.profileRatingModal) {
    dom.profileRatingClose.addEventListener("click", () => {
      dom.profileRatingModal.classList.add("is-hidden");
    });
  }

  // Rating stars selection.
  if (dom.ratingStars) {
    dom.ratingStars.querySelectorAll("[data-star]").forEach((button) => {
      button.addEventListener("click", () => {
        selectedRating = Number(button.getAttribute("data-star") || 0);
        dom.ratingStars.querySelectorAll("[data-star]").forEach((btn) => {
          btn.classList.toggle("is-active", btn === button);
        });
      });
    });
  }

  // Submit rating (seller or winner only).
  if (dom.ratingForm) {
    dom.ratingForm.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (!currentLot || !currentUser) {
        if (dom.ratingMessage) dom.ratingMessage.textContent = "Sign in to leave a review.";
        return;
      }
      const existingReview = currentLot && currentUser
        ? await getDocs(query(collection(db, "auctions", currentLot.id, "ratings"), where("raterId", "==", currentUser.uid)))
        : null;
      if (existingReview && !existingReview.empty) {
        if (dom.ratingMessage) dom.ratingMessage.textContent = "Review already submitted.";
        return;
      }
      if (!selectedRating) {
        if (dom.ratingMessage) dom.ratingMessage.textContent = "Select a star rating.";
        return;
      }
      const winningBid = getWinningBid(currentLot);
      const isWinner = !!(winningBid && winningBid.bidderId === currentUser.uid);
      const isSeller = !!(currentLot.ownerId && currentLot.ownerId === currentUser.uid);
      if (!isWinner && !isSeller) {
        if (dom.ratingMessage) dom.ratingMessage.textContent = "Only the seller or winning bidder can review.";
        return;
      }

      const raterRole = isSeller ? "Seller" : "Winner";
      const targetRole = isSeller ? "Winner" : "Seller";
      const targetId = isSeller ? winningBid?.bidderId || "" : currentLot.ownerId || "";
      const reviewText = dom.ratingReview?.value.trim() || "";

      try {
        await setDoc(
          doc(db, "auctions", currentLot.id, "ratings", currentUser.uid),
          {
            rating: selectedRating,
            review: reviewText,
            raterId: currentUser.uid,
            raterRole,
            targetId,
            targetRole,
            createdAt: serverTimestamp()
          },
          { merge: true }
        );
        if (targetId) {
          await setDoc(
            doc(db, "users", targetId, "ratings", currentUser.uid),
            {
              rating: selectedRating,
              review: reviewText,
              raterId: currentUser.uid,
              raterRole,
              targetId,
              targetRole,
              auctionId: currentLot.id,
              createdAt: serverTimestamp()
            },
            { merge: true }
          );
        }
        if (dom.ratingMessage) dom.ratingMessage.textContent = "Review saved.";
        selectedRating = 0;
        if (dom.ratingStars) {
          dom.ratingStars.querySelectorAll("[data-star]").forEach((btn) => {
            btn.classList.remove("is-active");
          });
        }
        if (dom.ratingReview) dom.ratingReview.value = "";
        loadRatings(currentLot);
      } catch (error) {
        if (dom.ratingMessage) dom.ratingMessage.textContent = error.message || "Unable to save review.";
      }
    });
  }

  // Viewer presence is initialized after the lot loads.
}

// Populate account tables for auctions won and items sold.
async function loadAccountTables(userId) {
  if (!userId) return;

  if (dom.wonBody) {
    dom.wonBody.innerHTML = "<tr><td colspan=\"3\">Loading...</td></tr>";
  }
  if (dom.soldBody) {
    dom.soldBody.innerHTML = "<tr><td colspan=\"3\">Loading...</td></tr>";
  }

  try {
    const auctionsRef = collection(db, "auctions");
    const snapshot = await getDocs(auctionsRef);
    const now = Date.now();
    const ended = snapshot.docs
      .map((docSnap) => ({ id: docSnap.id, ...docSnap.data() }))
      .filter((lot) => lot.endTime && lot.endTime <= now);

    // Auctions won
    if (dom.wonBody) {
      const wins = ended.filter((lot) => {
        const winningBid = getWinningBid(lot);
        return winningBid && winningBid.bidderId === userId;
      });
      if (wins.length === 0) {
        dom.wonBody.innerHTML = "<tr><td colspan=\"3\">No wins yet.</td></tr>";
      } else {
        dom.wonBody.innerHTML = wins
          .map((lot) => {
            const winningBid = getWinningBid(lot);
            const lotParam = lot.lotNumber ? `lot=${lot.lotNumber}` : `lotId=${lot.id}`;
            const lotLabel = lot.lotNumber ? ` • Lot #${lot.lotNumber}` : "";
            return `<tr><td>${lot.title || "Auction"}${lotLabel}</td><td>${formatCurrency(winningBid.amount)}</td><td><a class="link-button" href="auction.html?${lotParam}">View</a></td></tr>`;
          })
          .join("");
      }
    }

    // Items sold
    if (dom.soldBody) {
      const sold = ended.filter((lot) => lot.ownerId === userId);
      if (sold.length === 0) {
        dom.soldBody.innerHTML = "<tr><td colspan=\"3\">No sales yet.</td></tr>";
      } else {
        dom.soldBody.innerHTML = sold
          .map((lot) => {
            const winningBid = getWinningBid(lot);
            const finalAmount = winningBid ? formatCurrency(winningBid.amount) : formatCurrency(lot.currentBid || 0);
            const lotParam = lot.lotNumber ? `lot=${lot.lotNumber}` : `lotId=${lot.id}`;
            const lotLabel = lot.lotNumber ? ` • Lot #${lot.lotNumber}` : "";
            return `<tr><td>${lot.title || "Auction"}${lotLabel}</td><td>${finalAmount}</td><td><a class="link-button" href="auction.html?${lotParam}">View</a></td></tr>`;
          })
          .join("");
      }
    }
  } catch (error) {
    if (dom.wonBody) {
      dom.wonBody.innerHTML = `<tr><td colspan="3">${error.message || "Unable to load wins."}</td></tr>`;
    }
    if (dom.soldBody) {
      dom.soldBody.innerHTML = `<tr><td colspan="3">${error.message || "Unable to load sales."}</td></tr>`;
    }
  }
}

// Initialize the page based on whether we're on index or detail.
function init() {
  setupAuth();

  // Load auctions from Firestore.
  const auctionsRef = collection(db, "auctions");
  // If we're on the ended page, load all auctions; otherwise show active only.
  const auctionsQuery = dom.endedGrid ? auctionsRef : query(auctionsRef, where("status", "==", "active"));

  getDocs(auctionsQuery)
    .then((snapshot) => {
      lots = snapshot.docs.map((docSnap) => {
        const data = docSnap.data();
        return {
          id: docSnap.id,
          title: data.title,
          description: data.description,
          images: data.images && data.images.length > 0 ? data.images : ["https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=60"],
          lotNumber: data.lotNumber || null,
          startingBid: data.startingBid || 0,
          currentBid: data.currentBid || data.startingBid || 0,
          currentBidderId: data.currentBidderId || "",
          currentBidderName: data.currentBidderName || "",
          maxBids: Array.isArray(data.maxBids) ? data.maxBids : [],
          bids: Array.isArray(data.bids) ? data.bids : [],
          endTime: data.endTime || null,
          flashDurationMinutes: data.flashDurationMinutes || 0,
          flashStartAt: data.flashStartAt || null,
          city: data.city || "Daphne",
          ownerId: data.ownerId || "",
          ownerName: data.ownerName || "",
          ownerEmail: data.ownerEmail || "",
          status: data.status || "active"
        };
      });
      // Sort by end time ascending for a consistent listing order.
      lots.sort((a, b) => a.endTime - b.endTime);

      renderAuctionCards();
      renderEndedAuctionCards();

      const lotId = getLotIdFromUrl();
      const lotNumber = getLotNumberFromUrl();
      const selectedLot = lotNumber
        ? lots.find((item) => item.lotNumber === lotNumber)
        : lots.find((item) => item.id === lotId);

      if (dom.detailRoot && selectedLot) {
        renderAuctionDetail(selectedLot);
        setupBidForm(selectedLot);
        setupImageCarousel(selectedLot);
        loadChatMessages(selectedLot.id);
        hydrateSellerProfile(selectedLot);
        subscribeAuctionUpdates(selectedLot.id);
      } else if (dom.detailRoot && (lotId || lotNumber)) {
        // Fetch directly for ended auctions not in the active list.
        const fetchPromise = lotNumber
          ? getDocs(query(auctionsRef, where("lotNumber", "==", lotNumber)))
          : getDoc(doc(db, "auctions", lotId));
        Promise.resolve(fetchPromise)
          .then((docSnap) => {
            const snapDoc = docSnap.docs ? docSnap.docs[0] : docSnap;
            if (!snapDoc || !snapDoc.exists()) {
              dom.detailRoot.innerHTML =
                "<div class=\"detail-card\"><h2>Lot not found</h2><p>Return to the landing page to view active auctions.</p></div>";
              return;
            }
            const data = snapDoc.data();
            const fetchedLot = {
              id: snapDoc.id,
              title: data.title,
              description: data.description,
              images: data.images && data.images.length > 0 ? data.images : ["https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=60"],
              lotNumber: data.lotNumber || null,
              startingBid: data.startingBid || 0,
              currentBid: data.currentBid || data.startingBid || 0,
              currentBidderId: data.currentBidderId || "",
              currentBidderName: data.currentBidderName || "",
              maxBids: Array.isArray(data.maxBids) ? data.maxBids : [],
              bids: Array.isArray(data.bids) ? data.bids : [],
              endTime: data.endTime || null,
              flashDurationMinutes: data.flashDurationMinutes || 0,
              flashStartAt: data.flashStartAt || null,
              city: data.city || "Daphne",
              ownerId: data.ownerId || "",
              ownerName: data.ownerName || "",
              ownerEmail: data.ownerEmail || ""
            };
            renderAuctionDetail(fetchedLot);
            setupBidForm(fetchedLot);
            setupImageCarousel(fetchedLot);
            loadChatMessages(fetchedLot.id);
            hydrateSellerProfile(fetchedLot);
            subscribeAuctionUpdates(fetchedLot.id);
          })
          .catch(() => {
            dom.detailRoot.innerHTML =
              "<div class=\"detail-card\"><h2>Lot not found</h2><p>Return to the landing page to view active auctions.</p></div>";
          });
      }

      startCountdownTimers();
    })
    .catch((error) => {
      if (dom.auctionGrid) {
        dom.auctionGrid.innerHTML =
          `<div class="detail-card"><h2>Unable to load auctions</h2><p>${error?.message || "Please refresh or try again later."}</p></div>`;
      }
      if (dom.endedGrid) {
        dom.endedGrid.innerHTML =
          `<div class="detail-card"><h2>Unable to load auctions</h2><p>${error?.message || "Please refresh or try again later."}</p></div>`;
      }
    });
}

// Run initialization after DOM is ready.
document.addEventListener("DOMContentLoaded", init);
