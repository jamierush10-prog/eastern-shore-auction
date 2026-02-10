/* data.js - Mock auction data for Eastern Shore Auction
   This file is intentionally simple and well-commented so a future Firebase/Firestore
   data layer can replace the local array with minimal changes. */

// Export a constant array so it can be imported by app.js later.
const auctionLots = [
  // Each lot includes id, title, description, images[], startingBid, currentBid, bids[], endTime, city
  {
    id: "lot-1001",
    title: "Delta Table Saw with Mobile Base",
    description:
      "Well-maintained Delta 10-inch table saw with fence, miter gauge, and rolling base. Light surface rust, runs strong.",
    images: [
      "https://images.unsplash.com/photo-1505714197101-ff7e6c344d28?auto=format&fit=crop&w=1200&q=60",
      "https://images.unsplash.com/photo-1523413651479-597eb2da0ad6?auto=format&fit=crop&w=1200&q=60"
    ],
    startingBid: 120,
    currentBid: 185,
    bids: [
      { amount: 160, bidder: "J. Walker", time: Date.now() - 1000 * 60 * 60 * 5 },
      { amount: 175, bidder: "S. Tate", time: Date.now() - 1000 * 60 * 60 * 3 },
      { amount: 185, bidder: "L. Minor", time: Date.now() - 1000 * 60 * 60 * 1 }
    ],
    endTime: Date.now() + 1000 * 60 * 60 * 22,
    city: "Daphne"
  },
  {
    id: "lot-1002",
    title: "18' Skiff, Trailer Included",
    description:
      "Aluminum skiff with live well and trailer. Solid hull, clean title, ready for bay weekends and marsh runs.",
    images: [
      "https://images.unsplash.com/photo-1500375592092-40eb2168fd21?auto=format&fit=crop&w=1200&q=60",
      "https://images.unsplash.com/photo-1441906363162-903afd0d3d52?auto=format&fit=crop&w=1200&q=60"
    ],
    startingBid: 1500,
    currentBid: 1975,
    bids: [
      { amount: 1600, bidder: "C. Ellis", time: Date.now() - 1000 * 60 * 60 * 9 },
      { amount: 1825, bidder: "R. Boone", time: Date.now() - 1000 * 60 * 60 * 6 },
      { amount: 1975, bidder: "M. Harden", time: Date.now() - 1000 * 60 * 60 * 2 }
    ],
    endTime: Date.now() + 1000 * 60 * 60 * 12,
    city: "Fairhope"
  },
  {
    id: "lot-1003",
    title: "Antique Oak Sideboard",
    description:
      "Solid oak sideboard with original hardware. Good condition, rich patina, a few minor nicks.",
    images: [
      "https://images.unsplash.com/photo-1519710164239-da123dc03ef4?auto=format&fit=crop&w=1200&q=60",
      "https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=1200&q=60"
    ],
    startingBid: 240,
    currentBid: 310,
    bids: [
      { amount: 260, bidder: "A. Benson", time: Date.now() - 1000 * 60 * 60 * 7 },
      { amount: 295, bidder: "K. Lowe", time: Date.now() - 1000 * 60 * 60 * 5 },
      { amount: 310, bidder: "T. Grimes", time: Date.now() - 1000 * 60 * 60 * 4 }
    ],
    endTime: Date.now() + 1000 * 60 * 60 * 30,
    city: "Spanish Fort"
  },
  {
    id: "lot-1004",
    title: "Shop Air Compressor, 60 Gal",
    description:
      "Vertical 60-gallon compressor, 240V. Holds pressure well, recently serviced, includes regulator and hose.",
    images: [
      "https://images.unsplash.com/photo-1461151304267-38535e780c79?auto=format&fit=crop&w=1200&q=60",
      "https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=60"
    ],
    startingBid: 450,
    currentBid: 525,
    bids: [
      { amount: 475, bidder: "D. Keller", time: Date.now() - 1000 * 60 * 60 * 10 },
      { amount: 510, bidder: "P. Boyd", time: Date.now() - 1000 * 60 * 60 * 8 },
      { amount: 525, bidder: "N. Cruz", time: Date.now() - 1000 * 60 * 60 * 6 }
    ],
    endTime: Date.now() + 1000 * 60 * 60 * 18,
    city: "Daphne"
  },
  {
    id: "lot-1005",
    title: "Vintage Tackle Box + Coastal Gear",
    description:
      "Old-school metal tackle box with assorted lures, pliers, and line. Great starter kit for bay and marsh fishing.",
    images: [
      "https://images.unsplash.com/photo-1505761671935-60b3a7427bad?auto=format&fit=crop&w=1200&q=60",
      "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=60"
    ],
    startingBid: 40,
    currentBid: 68,
    bids: [
      { amount: 48, bidder: "H. Whit", time: Date.now() - 1000 * 60 * 60 * 3 },
      { amount: 60, bidder: "B. Sloan", time: Date.now() - 1000 * 60 * 60 * 2 },
      { amount: 68, bidder: "R. Fields", time: Date.now() - 1000 * 60 * 60 * 1 }
    ],
    endTime: Date.now() + 1000 * 60 * 60 * 6,
    city: "Fairhope"
  },
  {
    id: "lot-1006",
    title: "Farmhouse Dining Set (Table + 6 Chairs)",
    description:
      "Weathered wood dining set with six chairs. Sturdy build, comfortable height, ready for a refinishing project.",
    images: [
      "https://images.unsplash.com/photo-1519710164239-da123dc03ef4?auto=format&fit=crop&w=1200&q=60",
      "https://images.unsplash.com/photo-1505691938895-1758d7feb511?auto=format&fit=crop&w=1200&q=60"
    ],
    startingBid: 320,
    currentBid: 405,
    bids: [
      { amount: 350, bidder: "S. Cole", time: Date.now() - 1000 * 60 * 60 * 8 },
      { amount: 385, bidder: "M. Carr", time: Date.now() - 1000 * 60 * 60 * 4 },
      { amount: 405, bidder: "P. Grant", time: Date.now() - 1000 * 60 * 60 * 2 }
    ],
    endTime: Date.now() + 1000 * 60 * 60 * 26,
    city: "Spanish Fort"
  }
];

// Expose the data globally for vanilla HTML usage (simple script tag usage).
// In a future Firebase/Firestore setup, this could be replaced by a fetch call.
window.AUCTION_LOTS = auctionLots;
