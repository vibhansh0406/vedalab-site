# Veda Lab: Garhwal at sunrise

## What this site should do

Someone arriving from search should understand who made Veda-8B and CampusOne and be able to try either project immediately. The site should feel like Vibhansh Bamnia's own portfolio. The owner requested a fresh design and new animation across the site, informed by the Awwwards portfolio collection, while preserving Google and Bing verification.

The work covers the homepage, both project pages, the academic profile and the missing-page experience. Keep the current English-language content factual. Preserve URLs, downloads, tools, project sources, professional profiles, email and analytics choices. No new backend, chat service, mailing list, invented clients, benchmark claims, testimonials or generated portraits.

## Approaches

1. **Garhwal at sunrise (recommended).** A wide, illustrated mountain landscape ties the site to Garhwal and the author's interest in Earth sciences. The orange period in the existing identity becomes the sun. A single illustrated scene leads to two working demonstrations. This needs careful art direction at phone and desktop widths.
2. **A 3D laboratory object.** A manipulable model would suit the language model project, though the opening would give CampusOne less space. A real-time renderer would add startup, battery and fallback work.
3. **A type-led project index.** Direct, light and easy to maintain. It gives less room to the original motion and art that motivated the rebuild.

The first option is the proposed direction. Keep static HTML on Cloudflare Pages, with locally served CSS, fonts, illustrations and small JavaScript modules. This preserves searchability, the existing privacy model and direct access to the tools.

## Visitor experience

- **Product.** An independent AI research and software portfolio, with an open-weight model and an Android app for HNBGU students.
- **Use.** A student opens a tool on a phone; a developer compares files at a desk; a collaborator checks authorship or gets in touch.
- **Character.** Precise, atmospheric, personal.
- **Focal point.** An original layered Garhwal-inspired relief, with ink-blue foreground, misty distant ridges, warm paper sky, orange sun and subtle print texture. It is illustrative, with no assertion that the terrain or elevation is measured. Distinct compositions for narrow and wide screens.
- **Signature.** The solar disc carries the orange punctuation of the Veda Lab identity into the landscape. Use its shape sparingly in navigation and the project diagrams.

### Home

```text
Veda Lab•                       Work    About    Contact

Veda Lab                   [sun above distant peaks]
Independent AI research and software by Vibhansh Bamnia.
              [layers of the Garhwal landscape]

Veda-8B    Language model       CampusOne    Android app
```

Treat the first screen as one editorial composition. Use a very large, carefully spaced display face, a quiet text face and sparing technical labels. Both project names are real links in the first view at typical phone and laptop dimensions. Keep the header links and native scrolling. Avoid an intro gate, dashboard panels, scroll trapping and motion that obscures text.

As the visitor scrolls, the foreground and mist separate slightly, then give way to the work. The Veda-8B section uses four measured file sizes and an interactive layered graphic with an assemble/separate control. The CampusOne section shows an example attendance reading and a selectable notices preview. A compact profile explains Vibhansh's work and academic background; the footer includes email, copy feedback, professional links and optional analytics controls. Keep existing anchors including `#work`, `#about` and `#contact`.

### Inside pages

- `/veda-8b/`: make the file picker and local run instructions easy to find. Preserve `#notes`, `#builds`, the four exact file links, Q4_K_M default, session choice, matching command, copy fallback and the distinction between download size and runtime memory. Files remain reachable without JavaScript.
- `/campusone/`: show who the Android app serves, the real site, releases and source, then `#planner` with labelled fields, target, calculated advice, reset and understandable errors. Calculate on device. Keep valid boundary behavior, including a missed class with a 100% target. Examples must be identified.
- `/about/`: use Vibhansh Bamnia's name, co-founder role since 2025, B.Sc. Life Sciences at HNBGU, Zoology major, Geology minor, Microbiology MDC, research interests and the original profile links. Align heading, description and machine-readable data.
- `404.html`: a short explanation, home and project links and useful contact paths, in the same visual language. Unknown URLs still return 404.

### Motion and access

| Moment | Meaning | Behavior | Reduced motion |
| --- | --- | --- | --- |
| Landscape | Move from overview to work | Native scroll, bounded layer transforms; no permanent animation loop | Static composed landscape |
| Project graphic | See separate parts or compare sizes | Button-triggered assembly, short reveal based on visibility | Final state immediately |
| CampusOne example | Change the feature being examined | Short crossfade with pressed state | Instant selection |
| Links and copy actions | Show focus, press and success or failure | Immediate focus, 100–180 ms feedback, brief announced confirmation | Text and state remain |

Use native links and buttons, visible keyboard focus, a skip link, labelled form fields and polite status messages. Content is readable with scripts blocked. Preserve zoom and reflow at 320 CSS pixels. Primary touch targets aim for 44 CSS pixels or more. Check 4.5:1 contrast for regular text and 3:1 for large text and meaningful graphics. Existing analytics are off until the visitor opts in; Cloudflare's site analytics remain separate.

## Preservation and release

- Source: `vibhansh0406/vedalab-site` starting at `f0e9703`. Cloudflare Pages project `vedalab`, production `https://vedalab.pages.dev/`. The live deployment at discovery was `f6c1f09f-197b-42d4-8f20-816048c29dda`. Recheck the baseline before release.
- Keep `BingSiteAuth.xml` and `googlef74d89dabeb86ace.html` byte-identical to production, including line endings, and keep the original Google verification meta element once on each of the four canonical pages. Retain the deployment workflow's existing SHA-256 checks. Validate canonical URLs, robots, sitemap, valid JSON-LD and all internal anchors. The current About `ProfilePage` contains a surplus closing brace.
- Preserve security headers and the default-off GA4 consent script, storage key and behavior. No remote font or animation runtime, inline handlers or relaxed security policy. Keep build and review artifacts out of the published site. Update checks that depend on the previous illustration so they exercise the replacement motion, reduced-motion behavior and all retained interactions.
- Test at 320, 375/390, 768, 1280/1440 and 1920 pixels, including landscape, enlarged text, reduced motion, keyboard use, clipboard denial, disabled scripts, and mocked analytics network calls. Measure cold load and scrolling separately. Verify the staged output and take before/after captures. Owner review tasks: open a model build, try 15 attended of 20 with a 75% target, and find the author's email on a phone.
- Use a feature branch. A merge to `main` starts the existing GitHub Actions production deployment. Only publish with owner authorization. Preserve the previous Cloudflare deployment as rollback. Do not change DNS, account permissions, secrets, branch rules, Search Console or Bing account settings.

## Visual research

Source: [Awwwards portfolio collection](https://www.awwwards.com/websites/portfolio/). The following are general design observations from portfolio previews and public pages. No third-party artwork, text, code or recordings will be shipped from these sites.

| Ten composition references | Application |
| --- | --- |
| [Squee](https://squee.design/) | Place a clear description beside expressive type. |
| [Elmarie Woods](https://www.elmariedesigns.com/) | Make the author's work and background easy to scan. |
| [Jon C. Phillips](https://joncphillips.com/) | Use a human introduction and direct project links. |
| [Dylan Blaty](https://dylanblaty.com/) | Give each project a clear visual identity in sequence. |
| [Buro Landschap](https://burolandschap.be/) | Use landscape scale to frame the work. |
| [Unfable Studio](https://unfable.studio/) | Balance a broad image with restrained navigation. |
| [Pierce He](https://pyhe.me/) | Layer foreground and background with distinct silhouettes. |
| [Levon Gavalian](https://gavalian.com/) | Use a single dominant subject and brief opening copy. |
| [Sergio Aoun](https://www.sergioaoun.com/) | Use a decisive asymmetrical split between title and subject. |
| [Noah Cousineau](https://noahcousineau.com/) | Let the wordmark and one strong color establish identity. |

| Twelve art and interaction references | Application |
| --- | --- |
| [Orchestrated](https://orchestrated.nl/) | Atmosphere and depth around one luminous focal point. |
| [Andreas](https://andreas.vision/) | Make the sky part of the type composition. |
| [Craig Jamieson](https://craigjamieson.com/) | Pair a tactile object with explicit controls. |
| [Adam Perlis](https://adamperlis.com/) | Let visitors go straight to the work. |
| [musign](https://musign.net/en) | Stage one deep blue field with a clear silhouette. |
| [Geoffrey Heckmann](https://geoffreyheckmann.com/) | Use a warm circle as the visual center of movement. |
| [Mayadweep](https://prashantpathak.com/) | Build a recognizable sense of place. |
| [MODD](https://moddworks.com/) | Use a vivid accent selectively to direct attention. |
| [Anish Soni](https://anishdesignn.com/) | Distinguish project destinations at a glance. |
| [Kube & Pill](https://kubeandpill.xyz/) | Use precise technical marks in the model graphic. |
| [Carnevale](https://carnevale.co/) | Keep the reading area clear as surrounding objects change. |
| [The Manor](https://jeanmarcledoux.com/) | Carry one atmospheric motif through internal pages. |

The builder can choose the exact typefaces with redistribution rights, illustration technique, scene crops, breakpoints and transition curves based on rendered tests. The deliverable is a working original portfolio with a documented source and test path.
