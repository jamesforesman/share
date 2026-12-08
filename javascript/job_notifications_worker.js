//start with 5s interval, then 10s, then 30s, then 60s
const POLL_FREQ_ACTIVE_1 = 5*1000;
const POLL_FREQ_ACTIVE_2 = 10*1000;
const POLL_FREQ_ACTIVE_3 = 30*1000;
const POLL_FREQ_ACTIVE_4 = 60*1000;

const POLL_ACTIVE_1_TRESH = 3; //first 3*5 = 15s
const POLL_ACTIVE_2_TRESH = POLL_ACTIVE_1_TRESH + 12; //next 10*12 = 120s
const POLL_ACTIVE_3_TRESH = POLL_ACTIVE_2_TRESH + 20; //next 20*30 = 600s

let notificationsURL;
let isSharedWorker = true; //am I a SharedWorker vs. Worker
let isApp = false; //am I running on the WebMO mobile app vs. desktop
let activeTimeout;

//these items are written to session storage to preserve across page load
let pollCount;

//for SharedWorker (modern)
const ports = [];
onconnect = (e) => {
	const port = e.ports[0];
	ports.push(port);
		
	port.addEventListener("message", handleMessage);
	port.start();
}
//for WebWorker (legacy)
self.addEventListener("message", handleMessage);

function handleMessage(e) {
	const port = this;
	let params = e.data;
	
	switch(params.action) {
		case 'initialize':
			notificationsURL = params.url + "?username=" + params.username;
			isSharedWorker = params.isSharedWorker;
			isApp = params.isApp;
			const isStale = (Date.now() - params.timestamp) > 10000; //stale unless a simple page load
			pollCount = !isStale ? params.pollCount : 0;
			port.visibility = params.visibility;
			break;
		case 'disconnect':
			//remove port from list
			ports.splice(ports.indexOf(port), 1);
			return; //no update here
		case 'visibility_change':
			//track visibility of each window/port
			port.visibility = params.visibility;
			return; //no update here
		case 'refresh':
			//do nothing, but fetchNotification called below
			break;		
	}
	
	fetchNotifications();
}

function fetchNotifications() {
	fetch(notificationsURL)
		.then( response => response.json() )
		.then( data => processesNotificationData(data))
		.catch( error => setTimeout(fetchNotifications, POLL_FREQ_ACTIVE_1) );
}

function processesNotificationData(data) {

	pollCount++;
	
	//always ensure only a single timeout is active at once
	clearTimeout(activeTimeout);
	//determine next fetch based on active job status and pollCount
	if (data.activeJobCount > 0) {
		if (pollCount < POLL_ACTIVE_1_TRESH)
			activeTimeout = setTimeout(fetchNotifications, POLL_FREQ_ACTIVE_1);
		else if (pollCount < POLL_ACTIVE_2_TRESH)
			activeTimeout = setTimeout(fetchNotifications, POLL_FREQ_ACTIVE_2);
		else if (pollCount < POLL_ACTIVE_3_TRESH)
			activeTimeout = setTimeout(fetchNotifications, POLL_FREQ_ACTIVE_3);
		else
			activeTimeout = setTimeout(fetchNotifications, POLL_FREQ_ACTIVE_4);
	} else {
		pollCount = 0; //reset poll count for any new jobs to come
		//no refreshes from here on out -- a new job submission / page view
		//will automatically call fetchNotifications() anyway
	}
	
	if ("completedJob" in data) {
		notifyAll({
			action: "job_complete",
			foreground: isInForeground(),
			jobNumber: data.completedJob.jobNumber,
			jobStatus: data.completedJob.jobStatus
		});
	}
	
	if ("startedJob" in data) {
		notifyAll({
			action: "job_started",
			jobNumber: data.startedJob.jobNumber,
		});
		
		pollCount = 0; //reset poll count for this new job
	}
	
	notifyAll({
			action: "status_update",
			activeJobCount: data.activeJobCount,
			activeJobInfo: data.activeJobInfo
		});
	
	notifyAll({
			action: "save_state",
			pollCount: pollCount,
			timestamp: Date.now()
		});
		
	//special case for app: don't continue refreshing if we are in the background
	if (isApp && !isInForeground())
		clearTimeout(activeTimeout);
}

function notifyAll(msg) {
	if (isSharedWorker)
		ports.forEach( (port, index) => port.postMessage({...msg, portIndex: index}));
	else
		postMessage({...msg, portIndex: 0});
}

function isInForeground() {
	let webmoInForeground = false;	
	if (isSharedWorker)
		ports.forEach( (port) => webmoInForeground ||= (port.visibility == 'visible') );
	else
		webmoInForeground = this.visibility == 'visible';
	return webmoInForeground;
}