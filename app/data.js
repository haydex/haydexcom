/*
	HAYDEX portfolio app: content.
	Everything the app shows lives here. Edit this file to add a project, a job or a tool.
	Image paths are relative to the site root.
*/
window.HAYDEX = {
	person: {
		name: "Hayder",
		handle: "HAYDEX",
		greeting: "Hello earthlings!",
		title: "I'm Hayder, the astronaut.",
		lede: "I live in space and work with computers. I'm passionate about technology and art, a magical mixture for making magical products that can serve the human race.",
		motto: "God + Family + Work = Life",
		now: "Head of Design and Development for the web, COSMOS Research Group",
		story: [
			"As a Computer Science graduate and the holder of two Master's degrees, I have spent years studying and experimenting with web technologies. In 2005 I earned excellence for developing a website for my department at Al Nahrain University, and in 2011 I built OASIS, a custom web application for student applications to Iraqi universities, using Object Oriented Programming and database modeling.",
			"I then joined a well known TV channel in Dubai Media City, Al Sharqiya, as a front-end engineer. I used my academic background to stand out from the competition by designing and building a distinctive website with rich graphical interfaces.",
			"I enrolled in the Information Science PhD program at the University of Arkansas at Little Rock, where I work as a graduate assistant with the COSMOS research group. I design and develop the interfaces for two tools that track blogs and videos for malicious behavior: YouTube Tracker and Blogtrackers. COSMOS is funded by the NSF, the Office of Naval Research, the Air Force Research Lab, the Army Research Office and DARPA.",
			"Outside of work I love design, programming, photography, science fiction, time travel, animated movies, cycling and swimming."
		],
		mars: "https://mars.nasa.gov/layout/embed/send-your-name/mars2020/certificate/?cn=179334892163"
	},

	categories: [
		{ id: "research", label: "Research UIs", blurb: "Interfaces for studying online behavior, built for COSMOS." },
		{ id: "web", label: "Web pages", blurb: "Custom pages for alsharqiya.com, 100% in-house HTML, CSS, JavaScript and PHP." },
		{ id: "archive", label: "Archive", blurb: "Earlier web work and mockups." },
		{ id: "identity", label: "Logos & graphics", blurb: "Identity work for Al Sharqiya TV programmes." },
		{ id: "media", label: "Video & photo", blurb: "Interviews, animation and photography." }
	],

	projects: [
		{ id: "vtracker", cat: "research", title: "YouTube Video Tracker", org: "COSMOS", img: "images/vtracker.png", shot: true,
			text: "The interface for COSMOS's YouTube tracking tool, which helps researchers follow videos and channels for malicious behavior.",
			link: "https://haydex.github.io/vtracker/index.html", linkLabel: "Open the tracker" },
		{ id: "btracker", cat: "research", title: "Blog Tracker", org: "COSMOS", img: "images/btracker.png", shot: true,
			text: "The interface for Blogtrackers, the COSMOS tool for tracking blogs for malicious behavior.",
			link: "http://btracker.host.ualr.edu/", linkLabel: "Open Blog Tracker" },
		{ id: "covid", cat: "research", title: "COVID-19 Misinformation", org: "COSMOS", img: "images/covid-19.png", shot: true,
			text: "A COSMOS interface for exploring COVID-19 misinformation.",
			link: "https://cosmos.ualr.edu/covid-19", linkLabel: "Open the site" },
		{ id: "narrative", cat: "research", title: "Narrative Analysis Diagram", org: "COSMOS", img: "images/narrative-analysis.png", shot: true,
			text: "An interactive diagram for narrative analysis, built for COSMOS.",
			link: "https://haydex.github.io/narrative-analysis", linkLabel: "Open the diagram" },

		{ id: "sharqiya-front", cat: "web", title: "alsharqiya.com front page", org: "Al Sharqiya TV", year: 2015, img: "images/alsharqiyafrontpage.jpg", tall: true,
			text: "A redesign of the alsharqiya.com front page. HTML, CSS, JavaScript and PHP, all developed in-house." },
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
		{ id: "computer-science", cat: "archive", title: "Computer Science Department website", org: "Al Nahrain University", year: 2005, img: "images/computerscience.jpg",
			text: "A website made for the Al Nahrain Computer Science Department in 2005. It earned excellence.",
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

	journey: [
		{ kind: "work", start: 2017, end: null, title: "COSMOS Research Group", role: "Head of Design and Development for the web", place: "Little Rock", where: "Little Rock, Arkansas, United States" },
		{ kind: "education", start: 2019, end: 2019, title: "University of Arkansas at Little Rock", role: "Master's degree", note: "Analysed, designed and implemented a web-based software model for tracking user behavior.", place: "Little Rock", where: "Little Rock, Arkansas" },
		{ kind: "work", start: 2013, end: 2013, title: "University of Wollongong", role: "Lab Tutor, taught Introduction to Programming in C++", place: "Dubai", where: "Dubai Academic City" },
		{ kind: "education", start: 2011, end: 2011, title: "Al Nahrain University", role: "Master's degree in Computer Science", note: "Analysed, designed and implemented a web-based software model for student submissions to Iraqi universities.", place: "Baghdad", where: "Baghdad, Iraq", link: "https://www.researchgate.net/profile/Haydex_Kadhim", linkLabel: "ResearchGate" },
		{ kind: "work", start: 2008, end: 2019, title: "Al Sharqiya TV Channel", role: "Head of Design and Development for the web", place: "Dubai", where: "Dubai Media City" },
		{ kind: "work", start: 2008, end: 2008, title: "Emirates Institute", role: "Lab Tutor, taught basic computer skills", place: "Umm Al Quwain", where: "Umm Al Quwain" },
		{ kind: "education", start: 2006, end: 2007, title: "University of Science and Technology", role: "College of Dentistry", place: "Sanaa", where: "Sanaa, Yemen" },
		{ kind: "education", start: 2005, end: 2005, title: "Al Nahrain University", role: "Bachelor's degree in Computer Science", place: "Baghdad", where: "Baghdad, Iraq" },
		{ kind: "education", start: 1995, end: 2001, title: "Baghdad College High School", role: "High school", place: "Baghdad", where: "Baghdad, Iraq" }
	],

	/* Stops on the journey route, in the order Hayder arrived. */
	places: [
		{ id: "Baghdad", label: "Baghdad", country: "Iraq" },
		{ id: "Sanaa", label: "Sanaa", country: "Yemen" },
		{ id: "Umm Al Quwain", label: "Umm Al Quwain", country: "UAE" },
		{ id: "Dubai", label: "Dubai", country: "UAE" },
		{ id: "Little Rock", label: "Little Rock", country: "USA" }
	],

	tools: [
		{ group: "Code & data", items: ["Python", "JavaScript (ES6)", "HTML", "CSS", "PHP", "MySQL", "jQuery", "WordPress", "Databases", "Object Oriented Programming", "UML", "Data Visualization", "Data Science"] },
		{ group: "Design", items: ["Figma", "Sketch", "Adobe XD", "InVision Studio", "InVision Freehand", "Affinity Designer", "Adobe Photoshop", "Adobe Illustrator", "Autodesk SketchBook"] },
		{ group: "Motion, 3D & XR", items: ["Adobe After Effects", "Adobe Premiere", "Cinema 4D", "Autodesk 3ds Max", "Adobe Flash", "Unity", "AR / VR"] },
		{ group: "Workflow", items: ["GitHub", "VS Code", "Chrome DevTools", "MySQL Workbench", "Coda", "Slack", "Asana", "Trello"] }
	],

	contact: [
		{ label: "Email", value: "hayddex@gmail.com", href: "mailto:hayddex@gmail.com", copy: "hayddex@gmail.com" },
		{ label: "Phone", value: "+1 501 615 4662", href: "tel:+15016154662", copy: "+15016154662" },
		{ label: "Facebook", value: "facebook.com/haydex", href: "https://facebook.com/haydex" }
	]
};
