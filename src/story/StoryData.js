export const ENVIRONMENTAL_NOTES = {
  hospital_note: {
    title: 'Torn Note from Mira',
    author: 'Mira — Ward 3B',
    date: 'October 14, 2031',
    body: `Aryan — if you wake up before I get back, don't wait for me here.\n\nThe sirens didn't stop all night. The doctors locked the east wing after Patient Zero tore through the ER. Someone in a military jacket asked about my blood test — they said I had the same markers as "Vesper."\n\nI grabbed our spare radio frequency: 146.8 MHz. If you can reach the old communications tower northwest of the main avenue, listen for me. I'll stay alive.\n\nDon't let them take me without a fight.\n— Mira`
  },
  city_note: {
    title: 'Civil Evacuation Flyer',
    author: 'Emergency Directorate',
    date: 'October 16, 2031',
    body: `MANDATORY EVACUATION — DISTRICT 4\n\nAll uninfected citizens report to the Mercy Haven barricade east of Main Avenue. Shelter is fortified with working generators and medical triage.\n\nDO NOT approach the Military Checkpoint north of Cross Street without clearance. Do not engage the screaming variants — gunfire and shrieks draw swarms within blocks.\n\nIf you hear radio static on 146.8 MHz, seek high ground immediately.`
  },
  lab_note: {
    title: 'Dr. Rao Lab Log — Subject M',
    author: 'Dr. Arjun Rao, Helios Bio-Lab',
    date: 'September 29, 2031',
    body: `PROJECT VESPER — CLASSIFIED LOG #47\n\nThe pathogen was never natural. Command authorized weaponized neuro-adaptive strains to accelerate cellular regeneration. Within 36 hours of containment breach, the subjects' higher cognition collapsed while aggression spiked exponentially.\n\nOnly one outlier appeared in the screening pool: Mira S. (File 09-M). Her antibodies suppress Vesper replication without triggering psychosis.\n\nWhen the city fell, Sector 9 transported her to the quarantine vault before I could stop them. I hid my override notes on the main terminal.\n\nIf Aryan ever reads this — forgive us.`
  }
};

export const MISSIONS = [
  {
    id: 'm1_awakening',
    number: 1,
    title: 'THE AWAKENING',
    zone: 'St. Jude Hospital',
    brief: 'You wake alone inside an abandoned hospital, missing 48 hours of memory. Find a way out and gather supplies.',
    steps: [
      { id: 'search_hosp', text: 'Search the hospital ward for supplies & Mira’s note', target: { x: -65.5, z: 67 } },
      { id: 'grab_pistol', text: 'Recover the M9 Pistol near reception (optional: exit east)', target: { x: -56, z: 53.5 } },
      { id: 'exit_hosp', text: 'Open the Hospital Exit Doors to reach the city', target: { x: -48, z: 58 } }
    ]
  },
  {
    id: 'm2_dead_streets',
    number: 2,
    title: 'DEAD STREETS',
    zone: 'Dead City Streets',
    brief: 'Civilization collapsed overnight. Cross the infected avenue and salvage supplies before pushing northwest.',
    steps: [
      { id: 'reach_avenue', text: 'Explore the Dead City Streets', target: { x: 0, z: 38 } },
      { id: 'loot_city', text: 'Loot 2 supply containers in the city (0/2)', target: { x: -14, z: 48 } }
    ]
  },
  {
    id: 'm3_radio_signal',
    number: 3,
    title: 'THE RADIO SIGNAL',
    zone: 'Radio Outpost',
    brief: 'Mira’s note mentioned 146.8 MHz. Reach the communications tower and activate the emergency transceiver.',
    steps: [
      { id: 'reach_radio', text: 'Go to the Radio Outpost northwest of the city', target: { x: -56, z: -6.4 } },
      { id: 'use_radio', text: 'Activate the Emergency Radio Transceiver [E]', target: { x: -56, z: -6.4 } }
    ]
  },
  {
    id: 'm4_last_survivors',
    number: 4,
    title: 'LAST SURVIVORS',
    zone: 'Mercy Haven Shelter',
    brief: 'Elena answered on the radio. Reach Mercy Haven Shelter east of Cross Street and help them survive.',
    steps: [
      { id: 'reach_shelter', text: 'Find Mercy Haven Shelter & speak to Elena [E]', target: { x: 54, z: 16 } },
      { id: 'defend_shelter', text: 'Defend the shelter against the infected horde!', target: { x: 46, z: 20 } },
      { id: 'talk_elena_after', text: 'Report back to Elena inside the shelter [E]', target: { x: 54, z: 16 } }
    ]
  },
  {
    id: 'm5_hidden_truth',
    number: 5,
    title: 'THE HIDDEN TRUTH',
    zone: 'Helios Bio-Lab',
    brief: 'Enter the dark underground tunnel northwest and decrypt Project Vesper inside Helios Bio-Lab.',
    steps: [
      { id: 'enter_tunnel', text: 'Head through the Subway Tunnel to Helios Bio-Lab', target: { x: -36, z: -40 } },
      { id: 'use_terminal', text: 'Access the Helios Project Vesper Terminal [E]', target: { x: -65.5, z: -78 } }
    ]
  },
  {
    id: 'm6_find_mira',
    number: 6,
    title: 'FIND MIRA',
    zone: 'Sector 9 Facility',
    brief: 'Push past the Military Checkpoint, breach Sector 9, defeat Specimen Apex, and rescue Mira.',
    steps: [
      { id: 'reach_checkpoint', text: 'Cross the Military Checkpoint north of the avenue', target: { x: 0, z: -38 } },
      { id: 'reach_s9', text: 'Infiltrate Sector 9 Research Facility (East)', target: { x: 52, z: -64 } },
      { id: 'defeat_apex', text: 'Eliminate Specimen Apex guarding the vault', target: { x: 62, z: -70 } },
      { id: 'rescue_mira', text: 'Open the Quarantine Vault and reach Mira [E]', target: { x: 78.5, z: -80 } }
    ]
  }
];

export const DIALOGUES = {
  opening: [
    { speaker: 'ARYAN', text: 'My head... two days gone. The emergency power is dying.', duration: 4.5 },
    { speaker: 'ARYAN', text: 'Where is Mira? The beds are empty... I have to find a way out.', duration: 4.5 }
  ],
  city_enter: [
    { speaker: 'ARYAN', text: 'The whole city is silent. Broken cars, overgrown streets... how long was I out?', duration: 4.5 },
    { speaker: 'ARYAN', text: 'I need supplies first. Then I reach that radio tower Mira wrote about.', duration: 4.2 }
  ],
  radio_transmission: [
    { speaker: 'RADIO — 146.8 MHz', text: '[STATIC] ...Aryan? If you can hear this... don’t come in blind. They locked me inside Sector 9.', duration: 5.0 },
    { speaker: 'MIRA', text: 'They said my blood didn’t turn like the others... I’m scared, Aryan. Please find me.', duration: 4.8 },
    { speaker: 'ELENA (INTERCEPT)', text: 'Survivor at the tower! Cut the transmitter — noise pulls runners! East on Cross Street, Mercy Haven. Hurry.', duration: 5.2 }
  ],
  elena_meet: [
    { speaker: 'ELENA', text: 'You’re Aryan? That girl’s signal bounced through our relay two hours ago.', duration: 4.2 },
    { speaker: 'MARCUS', text: 'Bad news, Elena — that tower ping woke half the district! Runners moving on the west gate!', duration: 4.4 },
    { speaker: 'ELENA', text: 'Grab a spot by the gate and help us hold Mercy Haven. Then Dr. Rao will tell you where Helios keeps Sector 9’s keys.', duration: 5.0 }
  ],
  elena_after: [
    { speaker: 'ELENA', text: 'You fought like hell. Our med bay is wiped out though — two of our scouts are feverish.', duration: 4.6 },
    { speaker: 'DR. RAO', text: 'Aryan... I built the containment protocols at Helios Bio-Lab. The truth about the outbreak — and Mira — sits inside my terminal.', duration: 5.4 }
  ],
  rao_talk: [
    { speaker: 'DR. RAO', text: 'Follow the dark Subway Tunnel northwest to Helios Bio-Lab. Take caution — Runners hide in the steam.', duration: 4.8 },
    { speaker: 'DR. RAO', text: 'When you reach the Vesper Terminal, decide carefully. Humanity still needs a cure... if we can trust anyone with it.', duration: 5.0 }
  ],
  lab_truth: [
    { speaker: 'TERMINAL — PROJECT VESPER', text: 'DECRYPTION COMPLETE: Pathogen V-31 engineered for accelerated trauma repair. Unplanned mutation: total limbic hijack.', duration: 5.2 },
    { speaker: 'ARYAN', text: 'They created this... and they locked Mira up like a lab specimen. I’m going to Sector 9 and bringing her home.', duration: 5.0 }
  ],
  checkpoint_approach: [
    { speaker: 'ARYAN', text: 'Military Checkpoint. Heavy hardware... and something huge patrolling behind that armored truck.', duration: 4.6 }
  ],
  apex_warning: [
    { speaker: 'ARYAN', text: 'Sector 9! Wait—that creature on the helipad... Specimen Apex. I have to take it down to reach the vault!', duration: 4.8 }
  ],
  mira_reunion: [
    { speaker: 'MIRA', text: 'Aryan... you actually came. I didn’t think anyone remembered me.', duration: 4.6 },
    { speaker: 'ARYAN', text: 'I promised I’d never leave you behind. Let’s get out of here, Mira — the sun’s finally breaking.', duration: 5.0 }
  ]
};

export const STORY_CHOICES = {
  shelter_meds: {
    id: 'shelter_meds',
    title: 'Mercy Haven Dilemma',
    prompt: 'Two wounded scouts inside Mercy Haven are burning with fever. Will you donate a Bandage/Medkit to save them, or hoard your supplies for Sector 9?',
    options: [
      {
        id: 'share',
        label: 'Share Medical Supplies',
        detail: 'Save the scouts. Elena gives you 12× 5.56mm rounds & 6× Shotgun shells. (Compassionate path)'
      },
      {
        id: 'keep',
        label: 'Keep Supplies for Mira',
        detail: 'Protect your chances at Sector 9. No supplies lost, but Mercy Haven remembers. (Pragmatic path)'
      }
    ]
  },
  vesper_data: {
    id: 'vesper_data',
    title: 'The Truth About Project Vesper',
    prompt: 'The Helios terminal holds the complete Vesper virus genome and Mira’s immunity research. What will you do with the drive?',
    options: [
      {
        id: 'preserve',
        label: 'Preserve Vesper Research Drive',
        detail: 'Bring the data to Dr. Rao & Mira to pursue a global cure — risking someone weaponizing it again.'
      },
      {
        id: 'destroy',
        label: 'Purge & Destroy the Pathogen Data',
        detail: 'Wipe Project Vesper forever so no military can repeat 2031 — leaving humanity to rebuild naturally.'
      }
    ]
  }
};

export const ENDINGS = {
  hope_reborn: {
    tag: 'ENDING I — DAWN OF A CURE',
    title: 'HOPE REBORN',
    summary: 'Because you helped Mercy Haven and preserved Dr. Rao’s research drive, Elena’s survivors safely escorted you and Mira back to the shelter. Using Mira’s antibodies and the Vesper genome, Dr. Rao began synthesizing the first viable treatment in early 2032. Humanity survived its darkest winter — together.'
  },
  quiet_freedom: {
    tag: 'ENDING II — ASHES & SKY',
    title: 'A WORLD WITHOUT MONSTERS',
    summary: 'You wiped Project Vesper from the earth and returned Mira to the allies you defended at Mercy Haven. No cure emerged overnight, yet no warlord or scientist could ever unleash the pathogen again. Beyond the quarantine wall, Aryan and Mira walked toward the green valley as the rain cleared.'
  },
  lone_survivors: {
    tag: 'ENDING III — BLOOD & SILENCE',
    title: 'THE TWO OF US',
    summary: 'Distrusting every faction left standing, you kept your supplies and left Mercy Haven behind. When Sector 9 fell, Aryan and Mira vanished beyond the highway ridge with only a rifle, two backpacks, and each other. Survival was all that mattered — after the fall.'
  }
};
