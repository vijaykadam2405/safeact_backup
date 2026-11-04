window.PROTOTYPE = {
 "builtAt": "2026-11-03T10:45:24.582Z",
 "screens": [
  {
   "id": "00-sign-in",
   "file": "00-sign-in.png",
   "role": "signed-out",
   "width": 1440,
   "height": 900,
   "next": null,
   "hotspots": [
    {
     "x": 497,
     "y": 536,
     "w": 446,
     "h": 39,
     "label": "Sign in",
     "to": "01-home",
     "via": "sign-in"
    }
   ]
  },
  {
   "id": "01-home",
   "file": "01-home.png",
   "role": "Admin",
   "width": 1440,
   "height": 959,
   "next": null,
   "hotspots": [
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 859,
     "y": 184,
     "w": 554,
     "h": 59,
     "label": "Chakan 12/32 cameras · DGX Spark GB10 2 ONLINE",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 859,
     "y": 538,
     "w": 554,
     "h": 30,
     "label": "PPE violation 2",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 859,
     "y": 568,
     "w": 554,
     "h": 30,
     "label": "Near miss 2",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 859,
     "y": 598,
     "w": 554,
     "h": 30,
     "label": "Surface defect 2",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 859,
     "y": 658,
     "w": 554,
     "h": 30,
     "label": "Spill 1",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 859,
     "y": 718,
     "w": 554,
     "h": 30,
     "label": "Zone breach 1",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 859,
     "y": 808,
     "w": 554,
     "h": 30,
     "label": "Reading out of band 1",
     "to": "02-plant-overview",
     "via": "link"
    }
   ]
  },
  {
   "id": "02-plant-overview",
   "file": "02-plant-overview.png",
   "role": "Admin",
   "width": 1440,
   "height": 3193,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 748,
     "y": 505,
     "w": 36,
     "h": 16,
     "label": "Clips →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 748,
     "y": 568,
     "w": 36,
     "h": 16,
     "label": "Clips →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 748,
     "y": 632,
     "w": 36,
     "h": 16,
     "label": "Clips →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 748,
     "y": 695,
     "w": 36,
     "h": 16,
     "label": "Clips →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 748,
     "y": 759,
     "w": 36,
     "h": 16,
     "label": "Clips →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 748,
     "y": 823,
     "w": 36,
     "h": 16,
     "label": "Clips →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 1922,
     "w": 97,
     "h": 20,
     "label": "Out of tolerance",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 1949,
     "w": 79,
     "h": 20,
     "label": "PPE violation",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 1975,
     "w": 61,
     "h": 20,
     "label": "Near miss",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 2001,
     "w": 96,
     "h": 20,
     "label": "Unlisted vehicle",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 2027,
     "w": 26,
     "h": 20,
     "label": "Spill",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 2054,
     "w": 88,
     "h": 20,
     "label": "Surface defect",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 2080,
     "w": 121,
     "h": 20,
     "label": "Reading out of band",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 2106,
     "w": 93,
     "h": 20,
     "label": "Fire and smoke",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 2132,
     "w": 57,
     "h": 20,
     "label": "Crowding",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 2159,
     "w": 75,
     "h": 20,
     "label": "Zone breach",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 2185,
     "w": 86,
     "h": 20,
     "label": "Housekeeping",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 299,
     "y": 2211,
     "w": 66,
     "h": 20,
     "label": "Overspeed",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 1286,
     "y": 2566,
     "w": 39,
     "h": 15,
     "label": "Review",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 1286,
     "y": 2601,
     "w": 39,
     "h": 15,
     "label": "Review",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 1323,
     "y": 2721,
     "w": 78,
     "h": 25,
     "label": "Evidence →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 1323,
     "y": 2775,
     "w": 78,
     "h": 25,
     "label": "Evidence →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 1323,
     "y": 2828,
     "w": 78,
     "h": 25,
     "label": "Evidence →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 1323,
     "y": 2882,
     "w": 78,
     "h": 25,
     "label": "Evidence →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 1323,
     "y": 2936,
     "w": 78,
     "h": 25,
     "label": "Evidence →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 1323,
     "y": 2990,
     "w": 78,
     "h": 25,
     "label": "Evidence →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 1323,
     "y": 3043,
     "w": 78,
     "h": 25,
     "label": "Evidence →",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 1323,
     "y": 3097,
     "w": 78,
     "h": 25,
     "label": "Evidence →",
     "to": "11-evidence",
     "via": "link"
    }
   ]
  },
  {
   "id": "03-command-deck",
   "file": "03-command-deck.png",
   "role": "Admin",
   "width": 1440,
   "height": 900,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 139,
     "w": 101,
     "h": 39,
     "label": "Add model",
     "to": "05-add-model",
     "via": "link"
    },
    {
     "x": 262,
     "y": 241,
     "w": 279,
     "h": 165,
     "label": "READY Access & ANPR Reads plates at the gate and ties every ",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 553,
     "y": 241,
     "w": 279,
     "h": 165,
     "label": "READY PPE & Personnel Who is on the floor, what they are wea",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 844,
     "y": 241,
     "w": 279,
     "h": 165,
     "label": "PLANNED Industrial Vehicles Near-miss, loading and unloading",
     "to": "15-module-vehicles",
     "via": "link"
    }
   ]
  },
  {
   "id": "04-model-detail",
   "file": "04-model-detail.png",
   "role": "Admin",
   "width": 1440,
   "height": 1435,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 1340,
     "w": 1152,
     "h": 39,
     "label": "Back to command deck",
     "to": "03-command-deck",
     "via": "link"
    }
   ]
  },
  {
   "id": "05-add-model",
   "file": "05-add-model.png",
   "role": "Admin",
   "width": 1440,
   "height": 1083,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 972,
     "w": 77,
     "h": 39,
     "label": "Cancel",
     "to": "03-command-deck",
     "via": "link"
    }
   ]
  },
  {
   "id": "06-control-room-live",
   "file": "06-control-room-live.png",
   "role": "Admin",
   "width": 1440,
   "height": 1149,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 349,
     "y": 139,
     "w": 81,
     "h": 42,
     "label": "Cameras",
     "to": "07-control-room-cameras",
     "via": "click"
    },
    {
     "x": 434,
     "y": 139,
     "w": 139,
     "h": 42,
     "label": "Model assignment",
     "to": "08-control-room-assignment",
     "via": "click"
    },
    {
     "x": 577,
     "y": 139,
     "w": 68,
     "h": 42,
     "label": "Health",
     "to": "09-control-room-health",
     "via": "click"
    }
   ]
  },
  {
   "id": "07-control-room-cameras",
   "file": "07-control-room-cameras.png",
   "role": "Admin",
   "width": 1440,
   "height": 1631,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 1307,
     "y": 275,
     "w": 90,
     "h": 39,
     "label": "Add camera",
     "to": "10-add-camera",
     "via": "link"
    },
    {
     "x": 262,
     "y": 139,
     "w": 80,
     "h": 42,
     "label": "Live wall",
     "to": "06-control-room-live",
     "via": "click"
    },
    {
     "x": 433,
     "y": 139,
     "w": 139,
     "h": 42,
     "label": "Model assignment",
     "to": "08-control-room-assignment",
     "via": "click"
    },
    {
     "x": 576,
     "y": 139,
     "w": 68,
     "h": 42,
     "label": "Health",
     "to": "09-control-room-health",
     "via": "click"
    }
   ]
  },
  {
   "id": "08-control-room-assignment",
   "file": "08-control-room-assignment.png",
   "role": "Admin",
   "width": 1440,
   "height": 992,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 139,
     "w": 80,
     "h": 42,
     "label": "Live wall",
     "to": "06-control-room-live",
     "via": "click"
    },
    {
     "x": 346,
     "y": 139,
     "w": 81,
     "h": 42,
     "label": "Cameras",
     "to": "07-control-room-cameras",
     "via": "click"
    },
    {
     "x": 577,
     "y": 139,
     "w": 68,
     "h": 42,
     "label": "Health",
     "to": "09-control-room-health",
     "via": "click"
    }
   ]
  },
  {
   "id": "09-control-room-health",
   "file": "09-control-room-health.png",
   "role": "Admin",
   "width": 1440,
   "height": 1745,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 139,
     "w": 80,
     "h": 42,
     "label": "Live wall",
     "to": "06-control-room-live",
     "via": "click"
    },
    {
     "x": 346,
     "y": 139,
     "w": 81,
     "h": 42,
     "label": "Cameras",
     "to": "07-control-room-cameras",
     "via": "click"
    },
    {
     "x": 432,
     "y": 139,
     "w": 139,
     "h": 42,
     "label": "Model assignment",
     "to": "08-control-room-assignment",
     "via": "click"
    }
   ]
  },
  {
   "id": "10-add-camera",
   "file": "10-add-camera.png",
   "role": "Admin",
   "width": 1440,
   "height": 1152,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 1042,
     "w": 77,
     "h": 39,
     "label": "Cancel",
     "to": "07-control-room-cameras",
     "via": "link"
    }
   ]
  },
  {
   "id": "11-evidence",
   "file": "11-evidence.png",
   "role": "Admin",
   "width": 1440,
   "height": 1064,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    }
   ]
  },
  {
   "id": "12-discovery-review",
   "file": "12-discovery-review.png",
   "role": "Admin",
   "width": 1440,
   "height": 931,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    }
   ]
  },
  {
   "id": "13-model-registry",
   "file": "13-model-registry.png",
   "role": "Admin",
   "width": 1440,
   "height": 2550,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    }
   ]
  },
  {
   "id": "14-module-ppe",
   "file": "14-module-ppe.png",
   "role": "Admin",
   "width": 1440,
   "height": 1236,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    }
   ]
  },
  {
   "id": "15-module-vehicles",
   "file": "15-module-vehicles.png",
   "role": "Admin",
   "width": 1440,
   "height": 1463,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    }
   ]
  },
  {
   "id": "16-sharing-shares",
   "file": "16-sharing-shares.png",
   "role": "Admin",
   "width": 1440,
   "height": 1321,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 337,
     "y": 241,
     "w": 105,
     "h": 42,
     "label": "Requests (1)",
     "to": "17-sharing-requests",
     "via": "click"
    },
    {
     "x": 446,
     "y": 241,
     "w": 72,
     "h": 42,
     "label": "Groups",
     "to": "18-sharing-groups",
     "via": "click"
    },
    {
     "x": 522,
     "y": 241,
     "w": 60,
     "h": 42,
     "label": "Audit",
     "to": "19-sharing-audit",
     "via": "click"
    },
    {
     "x": 586,
     "y": 241,
     "w": 106,
     "h": 42,
     "label": "Direct grants",
     "to": "20-sharing-direct-grants",
     "via": "click"
    }
   ]
  },
  {
   "id": "17-sharing-requests",
   "file": "17-sharing-requests.png",
   "role": "Admin",
   "width": 1440,
   "height": 900,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 241,
     "w": 70,
     "h": 42,
     "label": "Shares",
     "to": "16-sharing-shares",
     "via": "click"
    },
    {
     "x": 446,
     "y": 241,
     "w": 72,
     "h": 42,
     "label": "Groups",
     "to": "18-sharing-groups",
     "via": "click"
    },
    {
     "x": 522,
     "y": 241,
     "w": 60,
     "h": 42,
     "label": "Audit",
     "to": "19-sharing-audit",
     "via": "click"
    },
    {
     "x": 586,
     "y": 241,
     "w": 106,
     "h": 42,
     "label": "Direct grants",
     "to": "20-sharing-direct-grants",
     "via": "click"
    }
   ]
  },
  {
   "id": "18-sharing-groups",
   "file": "18-sharing-groups.png",
   "role": "Admin",
   "width": 1440,
   "height": 955,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 241,
     "w": 70,
     "h": 42,
     "label": "Shares",
     "to": "16-sharing-shares",
     "via": "click"
    },
    {
     "x": 336,
     "y": 241,
     "w": 105,
     "h": 42,
     "label": "Requests (1)",
     "to": "17-sharing-requests",
     "via": "click"
    },
    {
     "x": 522,
     "y": 241,
     "w": 60,
     "h": 42,
     "label": "Audit",
     "to": "19-sharing-audit",
     "via": "click"
    },
    {
     "x": 586,
     "y": 241,
     "w": 106,
     "h": 42,
     "label": "Direct grants",
     "to": "20-sharing-direct-grants",
     "via": "click"
    }
   ]
  },
  {
   "id": "19-sharing-audit",
   "file": "19-sharing-audit.png",
   "role": "Admin",
   "width": 1440,
   "height": 900,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 241,
     "w": 70,
     "h": 42,
     "label": "Shares",
     "to": "16-sharing-shares",
     "via": "click"
    },
    {
     "x": 336,
     "y": 241,
     "w": 105,
     "h": 42,
     "label": "Requests (1)",
     "to": "17-sharing-requests",
     "via": "click"
    },
    {
     "x": 445,
     "y": 241,
     "w": 72,
     "h": 42,
     "label": "Groups",
     "to": "18-sharing-groups",
     "via": "click"
    },
    {
     "x": 586,
     "y": 241,
     "w": 106,
     "h": 42,
     "label": "Direct grants",
     "to": "20-sharing-direct-grants",
     "via": "click"
    }
   ]
  },
  {
   "id": "20-sharing-direct-grants",
   "file": "20-sharing-direct-grants.png",
   "role": "Admin",
   "width": 1440,
   "height": 1208,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 241,
     "w": 70,
     "h": 42,
     "label": "Shares",
     "to": "16-sharing-shares",
     "via": "click"
    },
    {
     "x": 336,
     "y": 241,
     "w": 105,
     "h": 42,
     "label": "Requests (1)",
     "to": "17-sharing-requests",
     "via": "click"
    },
    {
     "x": 445,
     "y": 241,
     "w": 72,
     "h": 42,
     "label": "Groups",
     "to": "18-sharing-groups",
     "via": "click"
    },
    {
     "x": 520,
     "y": 241,
     "w": 60,
     "h": 42,
     "label": "Audit",
     "to": "19-sharing-audit",
     "via": "click"
    }
   ]
  },
  {
   "id": "21-anpr-dashboard",
   "file": "21-anpr-dashboard.png",
   "role": "Admin",
   "width": 1440,
   "height": 2814,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 1321,
     "y": 1417,
     "w": 72,
     "h": 20,
     "label": "View all",
     "to": "32-anpr-vehicles",
     "via": "click"
    },
    {
     "x": 1292,
     "y": 2048,
     "w": 101,
     "h": 20,
     "label": "View Full Log",
     "to": "40-anpr-audit",
     "via": "click"
    },
    {
     "x": 1205,
     "y": 2139,
     "w": 85,
     "h": 32,
     "label": "Review",
     "to": "42-anpr-transaction",
     "via": "click"
    },
    {
     "x": 1205,
     "y": 2204,
     "w": 85,
     "h": 32,
     "label": "Review",
     "to": "42-anpr-transaction",
     "via": "click"
    },
    {
     "x": 1205,
     "y": 2269,
     "w": 85,
     "h": 32,
     "label": "Review",
     "to": "42-anpr-transaction",
     "via": "click"
    },
    {
     "x": 1205,
     "y": 2334,
     "w": 85,
     "h": 32,
     "label": "Review",
     "to": "42-anpr-transaction",
     "via": "click"
    },
    {
     "x": 1205,
     "y": 2399,
     "w": 85,
     "h": 32,
     "label": "Review",
     "to": "42-anpr-transaction",
     "via": "click"
    }
   ]
  },
  {
   "id": "22-anpr-inbound-capture",
   "file": "22-anpr-inbound-capture.png",
   "role": "Admin",
   "width": 1440,
   "height": 1092,
   "next": "23-anpr-inbound-verify",
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 279,
     "y": 843,
     "w": 168,
     "h": 42,
     "label": "Capture Plate",
     "to": "23-anpr-inbound-verify",
     "via": "chain"
    }
   ]
  },
  {
   "id": "23-anpr-inbound-verify",
   "file": "23-anpr-inbound-verify.png",
   "role": "Admin",
   "width": 1440,
   "height": 3175,
   "next": "24-anpr-inbound-material",
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 262,
     "y": 3076,
     "w": 153,
     "h": 42,
     "label": "← Back to Capture",
     "to": "22-anpr-inbound-capture",
     "via": "click"
    },
    {
     "x": 713,
     "y": 3074,
     "w": 701,
     "h": 45,
     "label": "APPROVE & PROCEED TO WEIGHBRIDGE →",
     "to": "24-anpr-inbound-material",
     "via": "chain"
    }
   ]
  },
  {
   "id": "24-anpr-inbound-material",
   "file": "24-anpr-inbound-material.png",
   "role": "Admin",
   "width": 1440,
   "height": 3629,
   "next": "25-anpr-inbound-review",
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 262,
     "y": 3530,
     "w": 140,
     "h": 42,
     "label": "← Back to Verify",
     "to": "23-anpr-inbound-verify",
     "via": "click"
    },
    {
     "x": 603,
     "y": 3528,
     "w": 811,
     "h": 45,
     "label": "MATERIAL VERIFIED — PROCEED TO REVIEW →",
     "to": "25-anpr-inbound-review",
     "via": "click"
    }
   ]
  },
  {
   "id": "25-anpr-inbound-review",
   "file": "25-anpr-inbound-review.png",
   "role": "Admin",
   "width": 1440,
   "height": 6000,
   "next": "21-anpr-dashboard",
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 279,
     "y": 6699,
     "w": 1118,
     "h": 40,
     "label": "Back to Material Step",
     "to": "24-anpr-inbound-material",
     "via": "click"
    }
   ]
  },
  {
   "id": "26-anpr-outbound-capture",
   "file": "26-anpr-outbound-capture.png",
   "role": "Admin",
   "width": 1440,
   "height": 1092,
   "next": "27-anpr-outbound-documents",
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 279,
     "y": 843,
     "w": 168,
     "h": 42,
     "label": "Capture Plate",
     "to": "27-anpr-outbound-documents",
     "via": "chain"
    }
   ]
  },
  {
   "id": "27-anpr-outbound-documents",
   "file": "27-anpr-outbound-documents.png",
   "role": "Admin",
   "width": 1440,
   "height": 2353,
   "next": "28-anpr-outbound-weight",
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 1022,
     "y": 2237,
     "w": 92,
     "h": 42,
     "label": "Back",
     "to": "26-anpr-outbound-capture",
     "via": "click"
    },
    {
     "x": 1126,
     "y": 2235,
     "w": 267,
     "h": 45,
     "label": "PROCEED TO WEIGHBRIDGE",
     "to": "28-anpr-outbound-weight",
     "via": "chain"
    }
   ]
  },
  {
   "id": "28-anpr-outbound-weight",
   "file": "28-anpr-outbound-weight.png",
   "role": "Admin",
   "width": 1440,
   "height": 3482,
   "next": "29-anpr-outbound-match",
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 840,
     "y": 3366,
     "w": 92,
     "h": 42,
     "label": "Back",
     "to": "27-anpr-outbound-documents",
     "via": "click"
    },
    {
     "x": 1081,
     "y": 3364,
     "w": 312,
     "h": 45,
     "label": "PROCEED TO MATCH TRANSACTION",
     "to": "29-anpr-outbound-match",
     "via": "chain"
    }
   ]
  },
  {
   "id": "29-anpr-outbound-match",
   "file": "29-anpr-outbound-match.png",
   "role": "Admin",
   "width": 1440,
   "height": 2952,
   "next": "30-anpr-outbound-review",
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 262,
     "y": 2852,
     "w": 154,
     "h": 42,
     "label": "← Back to Records",
     "to": "28-anpr-outbound-weight",
     "via": "click"
    },
    {
     "x": 606,
     "y": 2851,
     "w": 808,
     "h": 45,
     "label": "WEIGHT VERIFIED — PROCEED TO FINAL REVIEW →",
     "to": "30-anpr-outbound-review",
     "via": "click"
    }
   ]
  },
  {
   "id": "30-anpr-outbound-review",
   "file": "30-anpr-outbound-review.png",
   "role": "Admin",
   "width": 1440,
   "height": 4220,
   "next": "21-anpr-dashboard",
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 1018,
     "y": 4100,
     "w": 92,
     "h": 42,
     "label": "Back",
     "to": "29-anpr-outbound-match",
     "via": "click"
    }
   ]
  },
  {
   "id": "31-anpr-gate-cameras",
   "file": "31-anpr-gate-cameras.png",
   "role": "Admin",
   "width": 1440,
   "height": 2321,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    }
   ]
  },
  {
   "id": "32-anpr-vehicles",
   "file": "32-anpr-vehicles.png",
   "role": "Admin",
   "width": 1440,
   "height": 1281,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 1286,
     "y": 354,
     "w": 128,
     "h": 40,
     "label": "Add Vehicle",
     "to": "33-anpr-vehicle-new",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 543,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 597,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 651,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 705,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 759,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 813,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 867,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 921,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 975,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 1029,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 1083,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    },
    {
     "x": 1232,
     "y": 1137,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "34-anpr-vehicle-detail",
     "via": "click"
    }
   ]
  },
  {
   "id": "33-anpr-vehicle-new",
   "file": "33-anpr-vehicle-new.png",
   "role": "Admin",
   "width": 1440,
   "height": 1765,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 1166,
     "y": 1650,
     "w": 82,
     "h": 42,
     "label": "Cancel",
     "to": "32-anpr-vehicles",
     "via": "click"
    }
   ]
  },
  {
   "id": "34-anpr-vehicle-detail",
   "file": "34-anpr-vehicle-detail.png",
   "role": "Admin",
   "width": 1440,
   "height": 1822,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    }
   ]
  },
  {
   "id": "35-anpr-drivers",
   "file": "35-anpr-drivers.png",
   "role": "Admin",
   "width": 1440,
   "height": 1089,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 1293,
     "y": 354,
     "w": 121,
     "h": 40,
     "label": "Add Driver",
     "to": "36-anpr-driver-new",
     "via": "click"
    },
    {
     "x": 1260,
     "y": 543,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "37-anpr-driver-detail",
     "via": "click"
    },
    {
     "x": 1260,
     "y": 600,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "37-anpr-driver-detail",
     "via": "click"
    },
    {
     "x": 1260,
     "y": 657,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "37-anpr-driver-detail",
     "via": "click"
    },
    {
     "x": 1260,
     "y": 714,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "37-anpr-driver-detail",
     "via": "click"
    },
    {
     "x": 1260,
     "y": 771,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "37-anpr-driver-detail",
     "via": "click"
    },
    {
     "x": 1260,
     "y": 828,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "37-anpr-driver-detail",
     "via": "click"
    },
    {
     "x": 1260,
     "y": 885,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "37-anpr-driver-detail",
     "via": "click"
    },
    {
     "x": 1260,
     "y": 942,
     "w": 59,
     "h": 29,
     "label": "View",
     "to": "37-anpr-driver-detail",
     "via": "click"
    }
   ]
  },
  {
   "id": "36-anpr-driver-new",
   "file": "36-anpr-driver-new.png",
   "role": "Admin",
   "width": 1440,
   "height": 1656,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    },
    {
     "x": 1153,
     "y": 1542,
     "w": 82,
     "h": 42,
     "label": "Cancel",
     "to": "35-anpr-drivers",
     "via": "click"
    }
   ]
  },
  {
   "id": "37-anpr-driver-detail",
   "file": "37-anpr-driver-detail.png",
   "role": "Admin",
   "width": 1440,
   "height": 1260,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    }
   ]
  },
  {
   "id": "38-anpr-security",
   "file": "38-anpr-security.png",
   "role": "Admin",
   "width": 1440,
   "height": 903,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    }
   ]
  },
  {
   "id": "39-anpr-reports",
   "file": "39-anpr-reports.png",
   "role": "Admin",
   "width": 1440,
   "height": 1435,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    }
   ]
  },
  {
   "id": "40-anpr-audit",
   "file": "40-anpr-audit.png",
   "role": "Admin",
   "width": 1440,
   "height": 1554,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    }
   ]
  },
  {
   "id": "41-anpr-users",
   "file": "41-anpr-users.png",
   "role": "Admin",
   "width": 1440,
   "height": 1089,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    }
   ]
  },
  {
   "id": "42-anpr-transaction",
   "file": "42-anpr-transaction.png",
   "role": "Admin",
   "width": 1440,
   "height": 1355,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 1017,
     "y": 282,
     "w": 102,
     "h": 40,
     "label": "Configuration",
     "to": "43-anpr-settings",
     "via": "link"
    }
   ]
  },
  {
   "id": "43-anpr-settings",
   "file": "43-anpr-settings.png",
   "role": "Admin",
   "width": 1440,
   "height": 1584,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 0,
     "y": 137,
     "w": 235,
     "h": 36,
     "label": "Command deck",
     "to": "03-command-deck",
     "via": "link"
    },
    {
     "x": 0,
     "y": 175,
     "w": 235,
     "h": 36,
     "label": "Control room",
     "to": "06-control-room-live",
     "via": "link"
    },
    {
     "x": 0,
     "y": 212,
     "w": 235,
     "h": 36,
     "label": "Evidence",
     "to": "11-evidence",
     "via": "link"
    },
    {
     "x": 0,
     "y": 284,
     "w": 235,
     "h": 36,
     "label": "Access & ANPR",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 0,
     "y": 321,
     "w": 235,
     "h": 36,
     "label": "PPE & Personnel",
     "to": "14-module-ppe",
     "via": "link"
    },
    {
     "x": 0,
     "y": 359,
     "w": 235,
     "h": 36,
     "label": "Industrial Vehicles",
     "to": "15-module-vehicles",
     "via": "link"
    },
    {
     "x": 0,
     "y": 543,
     "w": 235,
     "h": 36,
     "label": "Discovery review",
     "to": "12-discovery-review",
     "via": "link"
    },
    {
     "x": 0,
     "y": 615,
     "w": 235,
     "h": 36,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    },
    {
     "x": 0,
     "y": 652,
     "w": 235,
     "h": 36,
     "label": "Shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 262,
     "y": 93,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "01-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 93,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "02-plant-overview",
     "via": "link"
    },
    {
     "x": 262,
     "y": 282,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "21-anpr-dashboard",
     "via": "link"
    },
    {
     "x": 341,
     "y": 282,
     "w": 75,
     "h": 40,
     "label": "Inbound",
     "to": "22-anpr-inbound-capture",
     "via": "link"
    },
    {
     "x": 416,
     "y": 282,
     "w": 83,
     "h": 40,
     "label": "Outbound",
     "to": "26-anpr-outbound-capture",
     "via": "link"
    },
    {
     "x": 499,
     "y": 282,
     "w": 104,
     "h": 40,
     "label": "Gate cameras",
     "to": "31-anpr-gate-cameras",
     "via": "link"
    },
    {
     "x": 603,
     "y": 282,
     "w": 74,
     "h": 40,
     "label": "Vehicles",
     "to": "32-anpr-vehicles",
     "via": "link"
    },
    {
     "x": 677,
     "y": 282,
     "w": 67,
     "h": 40,
     "label": "Drivers",
     "to": "35-anpr-drivers",
     "via": "link"
    },
    {
     "x": 744,
     "y": 282,
     "w": 73,
     "h": 40,
     "label": "Security",
     "to": "38-anpr-security",
     "via": "link"
    },
    {
     "x": 817,
     "y": 282,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "39-anpr-reports",
     "via": "link"
    },
    {
     "x": 888,
     "y": 282,
     "w": 69,
     "h": 40,
     "label": "Activity",
     "to": "40-anpr-audit",
     "via": "link"
    },
    {
     "x": 958,
     "y": 282,
     "w": 59,
     "h": 40,
     "label": "Users",
     "to": "41-anpr-users",
     "via": "link"
    },
    {
     "x": 278,
     "y": 440,
     "w": 148,
     "h": 37,
     "label": "Manage shared access",
     "to": "16-sharing-shares",
     "via": "link"
    },
    {
     "x": 438,
     "y": 440,
     "w": 101,
     "h": 37,
     "label": "Model registry",
     "to": "13-model-registry",
     "via": "link"
    }
   ]
  },
  {
   "id": "44-user-home",
   "file": "44-user-home.png",
   "role": "User",
   "width": 1440,
   "height": 1039,
   "next": null,
   "hotspots": [
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 27,
     "y": 125,
     "w": 183,
     "h": 46,
     "label": "Chakan · Shared insights",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 859,
     "y": 259,
     "w": 554,
     "h": 58,
     "label": "Chakan 12/32 cameras · DGX Spark GB10 2 ONLINE",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 859,
     "y": 377,
     "w": 554,
     "h": 30,
     "label": "PPE violation 1",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 859,
     "y": 407,
     "w": 554,
     "h": 30,
     "label": "Near miss 1",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 859,
     "y": 437,
     "w": 554,
     "h": 30,
     "label": "Spill 1",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 859,
     "y": 467,
     "w": 554,
     "h": 30,
     "label": "Surface defect 1",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 859,
     "y": 497,
     "w": 554,
     "h": 30,
     "label": "Zone breach 1",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 859,
     "y": 527,
     "w": 554,
     "h": 30,
     "label": "Reading out of band 1",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    }
   ]
  },
  {
   "id": "45-user-plant-overview-shared",
   "file": "45-user-plant-overview-shared.png",
   "role": "User",
   "width": 1440,
   "height": 1743,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "44-user-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 171,
     "w": 235,
     "h": 36,
     "label": "ANPR analytics",
     "to": "46-user-anpr-dashboard-shared",
     "via": "link"
    },
    {
     "x": 0,
     "y": 209,
     "w": 235,
     "h": 36,
     "label": "ANPR reports",
     "to": "47-user-anpr-reports-shared",
     "via": "link"
    },
    {
     "x": 262,
     "y": 83,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "44-user-home",
     "via": "link"
    }
   ]
  },
  {
   "id": "46-user-anpr-dashboard-shared",
   "file": "46-user-anpr-dashboard-shared.png",
   "role": "User",
   "width": 1440,
   "height": 1501,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "44-user-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 0,
     "y": 209,
     "w": 235,
     "h": 36,
     "label": "ANPR reports",
     "to": "47-user-anpr-reports-shared",
     "via": "link"
    },
    {
     "x": 262,
     "y": 83,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "44-user-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 83,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 341,
     "y": 348,
     "w": 71,
     "h": 40,
     "label": "Reports",
     "to": "47-user-anpr-reports-shared",
     "via": "link"
    }
   ]
  },
  {
   "id": "47-user-anpr-reports-shared",
   "file": "47-user-anpr-reports-shared.png",
   "role": "User",
   "width": 1440,
   "height": 1501,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "44-user-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 0,
     "y": 171,
     "w": 235,
     "h": 36,
     "label": "ANPR analytics",
     "to": "46-user-anpr-dashboard-shared",
     "via": "link"
    },
    {
     "x": 262,
     "y": 83,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "44-user-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 83,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 262,
     "y": 348,
     "w": 79,
     "h": 40,
     "label": "Overview",
     "to": "46-user-anpr-dashboard-shared",
     "via": "link"
    }
   ]
  },
  {
   "id": "48-user-access-denied",
   "file": "48-user-access-denied.png",
   "role": "User",
   "width": 1440,
   "height": 900,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "44-user-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 0,
     "y": 100,
     "w": 235,
     "h": 36,
     "label": "Plant overview",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 0,
     "y": 171,
     "w": 235,
     "h": 36,
     "label": "ANPR analytics",
     "to": "46-user-anpr-dashboard-shared",
     "via": "link"
    },
    {
     "x": 0,
     "y": 209,
     "w": 235,
     "h": 36,
     "label": "ANPR reports",
     "to": "47-user-anpr-reports-shared",
     "via": "link"
    },
    {
     "x": 262,
     "y": 83,
     "w": 31,
     "h": 17,
     "label": "Home",
     "to": "44-user-home",
     "via": "link"
    },
    {
     "x": 311,
     "y": 83,
     "w": 39,
     "h": 17,
     "label": "Chakan",
     "to": "45-user-plant-overview-shared",
     "via": "link"
    },
    {
     "x": 294,
     "y": 337,
     "w": 716,
     "h": 39,
     "label": "Return home",
     "to": "44-user-home",
     "via": "link"
    }
   ]
  },
  {
   "id": "49-user-request-access",
   "file": "49-user-request-access.png",
   "role": "User",
   "width": 1440,
   "height": 900,
   "next": null,
   "hotspots": [
    {
     "x": 0,
     "y": 0,
     "w": 236,
     "h": 60,
     "label": "SAFEACT VISION",
     "to": "44-user-home",
     "via": "link"
    },
    {
     "x": 1313,
     "y": 11,
     "w": 67,
     "h": 39,
     "label": "Sign out",
     "to": "00-sign-in",
     "via": "sign-out"
    },
    {
     "x": 58,
     "y": 215,
     "w": 716,
     "h": 39,
     "label": "Return home",
     "to": "44-user-home",
     "via": "link"
    }
   ]
  }
 ]
}
