/*
	HAYDEX portfolio: content.
	Everything the 3D portfolio and the portfolio app show lives here. Edit this file to add a project, a job or a tool.
	Image paths are relative to the site root.
*/
window.HAYDEX = {
	person: {
		name: "Hayder",
		handle: "HAYDEX",
		greeting: "Hello earthlings!",
		title: "I'm Hayder, the astronaut.",
		lede: "I live in space and work with computers. I'm a senior software engineer with a designer's eye, mixing technology and art to make products that serve the human race.",
		motto: "God + Family + Work = Life",
		now: "Senior Software Engineer at UAMS, Department of Biomedical Informatics",
		since: 2008,                 // the year the professional web work began
		story: [
			"I have been building for the web since 2008. Today I'm a senior software engineer at the University of Arkansas for Medical Sciences, in the Department of Biomedical Informatics, which hosts The Cancer Imaging Archive for the National Cancer Institute. I'm the top contributor to Mirabelle, the open-source viewer that curators use to mask protected health information out of DICOM and NIfTI medical images.",
			"I work with AI coding agents every day. I write the plan before the code, give the agent clear instructions and done-when checks, then review and correct what it writes, by prompt or by hand. My Ph.D. research at the University of Arkansas at Little Rock is about AI as well: it compares humans and AI agents as evaluators of a narrative visualization.",
			"Before UAMS I led UI/UX and front-end development at the COSMOS Research Center for more than six years, on VTracker and BlogTracker, two platforms that track narratives and malicious behavior on video sites and blogs. That work produced four co-authored papers, one of them a Best Paper at HUSO 2022, and I have reviewed papers for ACM ICMR since 2024.",
			"It all started in Baghdad. In 2005 I earned excellence for the website I built for my Computer Science department at Al-Nahrain University, and in 2011 I built OASIS, a custom web application for student applications to Iraqi universities. From 2008 to 2016 I designed and built alsharqiya.com for Al Sharqiya Television, Iraq's first private satellite TV network, in Dubai Media City.",
			"Outside of work I love design, programming, photography, science fiction, time travel, animated movies, cycling and swimming."
		],
		mars: "https://mars.nasa.gov/layout/embed/send-your-name/mars2020/certificate/?cn=179334892163"
	},

	categories: [
		{ id: "imaging", label: "Medical imaging", blurb: "Open-source software for curating medical images, built at UAMS." },
		{ id: "research", label: "Research UIs", blurb: "Interfaces for studying misinformation and online influence, built at the COSMOS Research Center." },
		{ id: "web", label: "Web pages", blurb: "Pages for alsharqiya.com, designed and built in-house with HTML, CSS, JavaScript, jQuery and PHP." },
		{ id: "archive", label: "Archive", blurb: "Earlier web work and mockups." },
		{ id: "identity", label: "Logos & graphics", blurb: "Identity work for Al Sharqiya TV programmes." },
		{ id: "media", label: "Video & photo", blurb: "Interviews, animation and photography." }
	],

	projects: [
		{ id: "mirabelle", cat: "imaging", title: "Mirabelle", org: "UAMS", year: "2024 – now", img: "images/mirabelle-poster.jpg",
			text: "The open-source viewer that curators of The Cancer Imaging Archive use to mask protected health information out of DICOM and NIfTI images. Built with React and Cornerstone3D. I'm its top contributor: I made large studies load in the browser and fixed defects that put curation results at risk." },

		{ id: "vtracker", cat: "research", title: "VTracker", org: "COSMOS", img: "images/vtracker-dashboard.jpg", shot: true,
			text: "The COSMOS platform for tracking narratives and malicious behavior on video sites, formerly YouTubeTracker. I led its UI/UX and front-end development, from wireframes to production code.",
			link: "https://haydex.github.io/vtracker/index.html", linkLabel: "Open the redesign concept" },
		{ id: "btracker", cat: "research", title: "BlogTracker", org: "COSMOS", img: "images/btracker-blog.jpg", shot: true,
			text: "The COSMOS platform for tracking narratives and malicious behavior on blogs, formerly Blogtrackers. I led its UI/UX and front-end development.",
			link: "http://btracker.host.ualr.edu/", linkLabel: "Open BlogTracker" },
		{ id: "covid", cat: "research", title: "COVID-19 Misinformation Tracker", org: "COSMOS", year: 2020, img: "images/covid-misinfo.jpg", shot: true,
			text: "The front-end pages of the center's public resource for tracking COVID-19 misinformation, built in November 2020.",
			link: "https://cosmos.ualr.edu/covid-19", linkLabel: "Open the site" },
		{ id: "narrative", cat: "research", title: "Narrative Analysis Visualization", org: "COSMOS", year: "2020 – 2021", img: "images/narrative-analysis.jpg", shot: true,
			text: "An interactive visualization for narrative analysis. I designed and built three versions of the prototype between 2020 and 2021.",
			link: "https://haydex.github.io/narrative-analysis", linkLabel: "Open the visualization" },

		{ id: "sharqiya-front", cat: "web", title: "alsharqiya.com front page", org: "Al Sharqiya TV", year: 2015, img: "images/alsharqiyafrontpage.jpg", tall: true,
			text: "The front page of alsharqiya.com, the website of Iraq's first private satellite TV network. I designed and built the UI in HTML, CSS, JavaScript and jQuery, and connected it to WordPress data with PHP." },
		{ id: "dahirat-al-jumua", cat: "web", title: "Dahirat Al Jumua", org: "Al Sharqiya TV", year: 2015, img: "images/dahirataljumuapage.jpg", tall: true,
			text: "Programme page for Dahirat Al Jumua on alsharqiya.com." },
		{ id: "flash-sport", cat: "web", title: "Flash Sport", org: "Al Sharqiya TV", year: 2015, img: "images/flashsportpage.jpg", tall: true,
			text: "Programme page for Flash Sport on alsharqiya.com." },
		{ id: "kahramana", cat: "web", title: "Kahramana", org: "Al Sharqiya TV", year: 2015, img: "images/kahramanapage.jpg", tall: true,
			text: "Programme page for Kahramana on alsharqiya.com." },
		{ id: "murasiloon", cat: "web", title: "Murasiloon", org: "Al Sharqiya TV", year: 2015, img: "images/murasiloonpage.jpg", tall: true,
			text: "Programme page for Murasiloon on alsharqiya.com." },
		{ id: "attag", cat: "web", title: "Attag", org: "Al Sharqiya TV", year: 2015, img: "images/attagpage.jpg", tall: true,
			text: "Programme page for Attag on alsharqiya.com." },
		{ id: "zaraq-waraq-2", cat: "web", title: "Zaraq Waraq 2", org: "Al Sharqiya TV", year: 2015, img: "images/zaraqwaraq2.jpg", tall: true,
			text: "Programme page for Zaraq Waraq 2 on alsharqiya.com." },
		{ id: "khairat-ramadan", cat: "web", title: "Khairat Ramadan", org: "Al Sharqiya TV", year: 2015, img: "images/khairatramadanpage.jpg", tall: true,
			text: "Programme page for Khairat Ramadan on alsharqiya.com." },
		{ id: "al-burj-al-ali", cat: "web", title: "Al Burj Al Ali", org: "Al Sharqiya TV", year: 2015, img: "images/alburjalali.jpg", tall: true,
			text: "Programme page for Al Burj Al Ali on alsharqiya.com." },
		{ id: "zaraq-waraq-1", cat: "web", title: "Zaraq Waraq 1", org: "Al Sharqiya TV", year: 2015, img: "images/zaraqwaraq1.jpg", tall: true,
			text: "Programme page for Zaraq Waraq 1 on alsharqiya.com." },
		{ id: "futoorkum-alaina", cat: "web", title: "Futoorkum Alaina", org: "Al Sharqiya TV", year: 2015, img: "images/futoorkumalaina.jpg", tall: true,
			text: "Programme page for Futoorkum Alaina on alsharqiya.com." },

		{ id: "news-mockup", cat: "archive", title: "Al Sharqiya news page mockup", org: "Al Sharqiya TV", year: 2011, img: "images/alsharqiyanewspage.jpg", tall: true,
			text: "A 2011 mockup of the Al Sharqiya news page." },
		{ id: "programs-mockup", cat: "archive", title: "Al Sharqiya programs page mockup", org: "Al Sharqiya TV", year: 2011, img: "images/alsharqiyaprograms.jpg", tall: true,
			text: "A 2011 mockup of the Al Sharqiya programs page." },
		{ id: "computer-science", cat: "archive", title: "Computer Science Department website", org: "Al-Nahrain University", year: 2005, img: "images/computerscience.jpg",
			text: "The website I made for the Computer Science Department at Al-Nahrain University in 2005. It earned excellence.",
			link: "http://www.haydex.com/computer-science/", linkLabel: "Visit the 2005 site" },

		{ id: "life-logo", cat: "identity", title: "Life", org: "Al Sharqiya TV", img: "images/lifelogo.png", logo: true,
			text: "Logo for the Life programme on Al Sharqiya TV." },
		{ id: "wiyana-logo", cat: "identity", title: "Wiyana", org: "Al Sharqiya TV", img: "images/wiyanalogo.png", logo: true,
			text: "Logo for the Wiyana programme on Al Sharqiya TV." },
		{ id: "iftah-ya-simsim-logo", cat: "identity", title: "Iftah Ya Simsim", org: "Al Sharqiya TV", img: "images/iftahyasimsimlogo.png", logo: true,
			text: "Logo for Iftah Ya Simsim on Al Sharqiya TV." },
		{ id: "new-year-2016", cat: "identity", title: "Happy New Year 2016", org: "Al Sharqiya TV", year: 2016, img: "images/merrychristmas.png", logo: true,
			text: "A seasonal greeting card for the 2016 new year." },

		{ id: "tv-interview", cat: "media", title: "Personal TV interview", org: "Al Sharqiya TV", year: 2015, img: "images/interview.jpg",
			text: "A personal interview on Al Sharqiya TV.",
			link: "https://www.youtube.com/watch?v=QOlTGA3RE8I", linkLabel: "Watch on YouTube" },
		{ id: "the-6th-class", cat: "media", title: "The 6th Class", year: 2003, img: "images/the6thclass-poster.jpg", video: "videos/the6thclass.mp4",
			text: "A simple Flash animation I made back in 2003." },
		{ id: "haydography", cat: "media", title: "HAYDOGRAPHY", img: "images/haydography.jpg",
			text: "My photography, collected on Flickr.",
			link: "https://www.flickr.com/photos/haydex/", linkLabel: "See the photos on Flickr" },
		{ id: "my-world", cat: "media", title: "My World!", img: "images/myworld.jpg",
			text: "My desk, with the Flash Sport page on screen." }
	],

	/* The projects the 3D portfolio hangs in its gallery, in order. Ids from the list above. */
	featured: ["mirabelle", "vtracker", "narrative", "btracker", "covid", "sharqiya-front", "computer-science", "life-logo", "the-6th-class", "haydography"],

	/* Papers I co-authored, newest first. */
	publications: [
		{ title: "Analyzing Narrative Evolution about South China Sea Dispute on YouTube: An Exploratory Study using GPT-3", venue: "SBP-BRiMS", year: 2023, note: "Working paper" },
		{ title: "Extracting and Visualizing Narratives from Social Video Sharing Platforms", venue: "HUSO", year: 2022, note: "Best Paper Award" },
		{ title: "Stories from Blogs: Computational Extraction and Visualization of Narratives", venue: "Text2Story Workshop at ECIR", year: 2021,
			link: "https://ir.webis.de/anthology/2021.ecir_workshop-2021text2story.6" },
		{ title: "A Public Online Resource to Track COVID-19 Misinfodemic", venue: "Social Network Analysis and Mining", year: 2021,
			link: "https://doi.org/10.1007/s13278-021-00748-w" }
	],

	/*
		Programming, design and teaching roles, newest first. The 3D portfolio draws each one as an orbit.
		start and end are years (end: null means today). when is the text shown instead of the plain years,
		and from / to place the arc on the dial more exactly, as years with a fraction (2023.58 is August 2023).
	*/
	experience: [
		{ id: "uams", org: "University of Arkansas for Medical Sciences", short: "UAMS", where: "Little Rock, Arkansas", start: 2023, end: null, from: 2023.58, when: "Aug 2023 – now",
			role: "Senior Software Engineer",
			summary: "I build tools for the Department of Biomedical Informatics, which hosts The Cancer Imaging Archive, a global public archive of de-identified cancer imaging, for the National Cancer Institute.",
			points: [
				"Top contributor to Mirabelle, the open-source viewer curators use to mask PHI out of DICOM and NIfTI images.",
				"Made large studies load in the browser: streamed NIfTI, first-slice previews, queued downloads and cache eviction.",
				"Fixed defects that put curation results at risk, including race conditions while moving between exams.",
				"Worked across the stack: the POSDA Release UI in strict TypeScript, the Angular front end of the TCIA Data Retriever and Python scripts that correct DICOM tags."
			],
			stack: ["React", "JavaScript", "TypeScript", "Cornerstone3D", "Angular", "Python", "DICOM / NIfTI"] },
		{ id: "cosmos", org: "COSMOS Research Center", short: "COSMOS", where: "University of Arkansas at Little Rock", start: 2017, end: 2023, to: 2023.62, when: "Jan 2017 – Aug 2023",
			role: "UI/UX & Front-End Team Lead",
			summary: "Graduate research assistant at a social-computing research center that studies misinformation and online influence, funded by NSF, ONR, ARO, AFRL and DARPA.",
			points: [
				"Led UI/UX and front-end development for VTracker and BlogTracker, which track narratives and malicious behavior on video sites and blogs.",
				"Guided 4+ UI/UX designers and worked with 5+ front-end engineers and 3+ testers. Interviewed candidates and helped hire.",
				"Built the front-end pages of the COVID-19 misinformation tracker and three versions of a narrative-analysis visualization.",
				"Co-authored four papers, including the HUSO 2022 Best Paper."
			],
			stack: ["JavaScript", "jQuery", "HTML5", "CSS3", "PHP", "MySQL", "Data visualization", "Adobe XD"] },
		{ id: "sharqiya", org: "Al Sharqiya Television", short: "Al Sharqiya TV", where: "Dubai Media City", start: 2008, end: 2016, when: "2008 – Dec 2016",
			role: "Front-End Engineer, UI/UX Team Lead",
			summary: "I designed and built the website of Iraq's first private satellite TV network, and led its small web team.",
			points: [
				"Designed and built the UI of alsharqiya.com. The design launched in 2012 and ran until April 2020.",
				"Modeled the site's MySQL database, connected the UI to WordPress data with PHP and built an online application system for a TV program.",
				"Designed logos and graphics for programmes such as Life, Wiyana and Iftah Ya Simsim."
			],
			stack: ["HTML", "CSS", "JavaScript", "jQuery", "PHP", "MySQL", "WordPress", "Photoshop", "Illustrator"] },
		{ id: "uow", org: "University of Wollongong in Dubai", short: "Wollongong in Dubai", where: "Dubai", start: 2013, end: 2013,
			role: "Lab Instructor, C++ Programming",
			summary: "I taught the lab sessions for C++ programming and the basics of object-oriented programming.",
			stack: ["C++", "Object-oriented programming", "Teaching"] },
		{ id: "oasis", org: "Al-Nahrain University", short: "OASIS", where: "Baghdad, Iraq", start: 2011, end: 2011,
			role: "OASIS, a university application system",
			summary: "A custom web application for student applications to Iraqi universities, built with object-oriented programming and database modeling.",
			stack: ["Object-oriented programming", "Databases", "UML"] },
		{ id: "emirates", org: "Emirates Institute", short: "Emirates Institute", where: "Umm Al Quwain", start: 2008, end: 2008,
			role: "Instructor, Basic Computer Skills and ICDL",
			summary: "I taught a three-month course in basic computer skills and ICDL.",
			stack: ["Teaching"] },
		{ id: "department-site", org: "Al-Nahrain University", short: "Department website", where: "Baghdad, Iraq", start: 2005, end: 2005,
			role: "Computer Science Department website",
			summary: "A website for my own department at university. It earned excellence.",
			stack: ["HTML", "CSS"] }
	],

	/* Work and education, by place. when is the text shown instead of the plain years. */
	journey: [
		{ kind: "work", start: 2023, end: null, when: "Aug 2023 – now", title: "University of Arkansas for Medical Sciences", role: "Senior Software Engineer, Department of Biomedical Informatics", place: "Little Rock", where: "Little Rock, Arkansas, United States" },
		{ kind: "education", start: 2027, end: 2027, when: "Expected 2027", title: "University of Arkansas at Little Rock", role: "Ph.D. in Computer and Information Sciences", note: "Research: humans and AI agents as evaluators of a narrative visualization.", place: "Little Rock", where: "Little Rock, Arkansas" },
		{ kind: "work", start: 2017, end: 2023, when: "Jan 2017 – Aug 2023", title: "COSMOS Research Center", role: "UI/UX & Front-End Team Lead, Graduate Research Assistant", place: "Little Rock", where: "University of Arkansas at Little Rock" },
		{ kind: "education", start: 2019, end: 2019, title: "University of Arkansas at Little Rock", role: "Master of Science in Applied Science", note: "Analysed, designed and implemented a web-based software model for tracking user behavior.", place: "Little Rock", where: "Little Rock, Arkansas" },
		{ kind: "work", start: 2013, end: 2013, title: "University of Wollongong in Dubai", role: "Lab Instructor, taught C++ programming", place: "Dubai", where: "Dubai, United Arab Emirates" },
		{ kind: "education", start: 2011, end: 2011, title: "Al-Nahrain University", role: "Master of Science in Computer Science", note: "Analysed, designed and implemented a web-based software model for student submissions to Iraqi universities.", place: "Baghdad", where: "Baghdad, Iraq", link: "https://www.researchgate.net/profile/Haydex_Kadhim", linkLabel: "ResearchGate" },
		{ kind: "work", start: 2008, end: 2016, when: "2008 – Dec 2016", title: "Al Sharqiya Television", role: "Front-End Engineer, UI/UX Team Lead", place: "Dubai", where: "Dubai Media City" },
		{ kind: "work", start: 2008, end: 2008, title: "Emirates Institute", role: "Instructor, Basic Computer Skills and ICDL", place: "Umm Al Quwain", where: "Umm Al Quwain" },
		{ kind: "education", start: 2006, end: 2007, title: "University of Science and Technology", role: "College of Dentistry", place: "Sanaa", where: "Sanaa, Yemen" },
		{ kind: "education", start: 2005, end: 2005, title: "Al-Nahrain University", role: "Bachelor of Science in Computer Science", place: "Baghdad", where: "Baghdad, Iraq" },
		{ kind: "education", start: 1995, end: 2001, title: "Baghdad College High School", role: "High school", place: "Baghdad", where: "Baghdad, Iraq" }
	],

	/* Stops on the journey route, in the order Hayder arrived. */
	places: [
		{ id: "Baghdad", label: "Baghdad", country: "Iraq", lat: 33.3152, lon: 44.3661 },
		{ id: "Sanaa", label: "Sanaa", country: "Yemen", lat: 15.3694, lon: 44.1910 },
		{ id: "Umm Al Quwain", label: "Umm Al Quwain", country: "UAE", lat: 25.5647, lon: 55.5552 },
		{ id: "Dubai", label: "Dubai", country: "UAE", lat: 25.2048, lon: 55.2708 },
		{ id: "Little Rock", label: "Little Rock", country: "USA", lat: 34.7465, lon: -92.2896 }
	],

	/* Each group is a constellation in the 3D portfolio. note is one line about the group. */
	tools: [
		{ group: "Languages", note: "What I write in, every day.",
			items: ["JavaScript (ES6+)", "TypeScript", "Python", "PHP", "SQL", "HTML5", "CSS3"] },
		{ group: "Front end", note: "Frameworks and build tools for the browser.",
			items: ["React 19", "Redux Toolkit", "React Router", "Next.js", "Angular", "Vite", "webpack", "Tailwind CSS", "jQuery", "Data visualization"] },
		{ group: "AI agents & evaluation", note: "How I build with coding agents, and how my research measures them.",
			items: ["Claude Code", "GitHub Copilot", "ChatGPT", "Gemini", "AGENTS.md files", "Implementation plans", "Agent code review", "LLM prompting", "Human vs. AI evaluation", "Calibration metrics", "Cohen's kappa", "Likert-scale surveys"] },
		{ group: "Medical imaging", note: "The formats, viewers and servers behind my work at UAMS.",
			items: ["DICOM", "NIfTI", "Cornerstone3D", "OHIF Viewer", "Orthanc", "POSDA", "PHI de-identification"] },
		{ group: "Tooling", note: "What keeps a codebase and a team moving.",
			items: ["Git", "GitHub Actions", "Vitest", "ESLint", "Prettier", "Bun", "PostgreSQL", "MySQL", "WordPress", "VS Code", "Chrome DevTools", "ClickUp", "Slack"] },
		{ group: "Design & motion", note: "Where the art half of the mixture comes from.",
			items: ["Figma", "Adobe XD", "Illustrator", "Photoshop", "Affinity Designer", "Sketch", "Wireframing", "Prototyping", "After Effects", "Premiere", "Cinema 4D", "3ds Max"] }
	],

	contact: [
		{ label: "Email", value: "hayddex@gmail.com", href: "mailto:hayddex@gmail.com", copy: "hayddex@gmail.com" },
		{ label: "Phone", value: "+1 501 615 4662", href: "tel:+15016154662", copy: "+15016154662" },
		{ label: "LinkedIn", value: "linkedin.com/in/haydex", href: "https://www.linkedin.com/in/haydex" },
		{ label: "GitHub", value: "github.com/haydex", href: "https://github.com/haydex" },
		{ label: "Facebook", value: "facebook.com/haydex", href: "https://facebook.com/haydex" }
	]
};
