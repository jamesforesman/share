function CreateJob(form)
{
	if (iOS) {
		bridge.send("newJob");
		return;
	}
	
	if (android) {
		moledit.newJob();
		return;
	}
	
	window.location.href="build_molecule.cgi";
}

function ManageFolders(form)
{
	window.location.href=`${url_cgiBase}/edituser.cgi?activeTab=2`;
}


function OpenJupyter(form)
{
	window.open(jupyterUrl);
}

function Help()
{
	window.open(`${url_htmlBase}/help/JobManagement.html`);
}

function EmptyTrash()
{
	if (window.confirm("There are " + document.form.trashJobs.value + " items in your trash.  OK to permanently delete them now, or Cancel to leave them in Trash."))
	{
		document.form.operation.value="EmptyTrash";
		document.form.submit();
		return;
	}
}

function ReParse()
{
	document.form.operation.value = "ReParse";
	if (window.confirm('This make take a while.  Continue?'))
		document.form.submit();
}


function Logout()
{
	if (iOS)
	{
		bridge.send("logout");
		return;
	}
	
	if (android)
	{
		moledit.logout();
		return;
	}
	
	if (document.form.trashJobs.value > 0)
	{
		if (window.confirm("You have jobs in your trash folder.  Do you wish to permanently delete them now?"))
		{
			document.form.operation.value="CleanupTrash";
			document.form.submit();
			return;
		}
	}
	
	DoLogout();
}

function HandleStatusUpdate(e)
{
	//helper functions
	const sec_to_hr_min_sec = (input) => {
		hr = Math.trunc(input/3600);
		min = Math.trunc((input - hr*3600)/60);
		sec = (input % 60);
		min = min < 10 && hr > 0 ? min = "0"  + min : min;
		sec = sec < 10 && min > 0 ? sec = "0"  + sec : sec;
			
		if (input < 60)
			return input + " sec";
		else if (input < 3600)
			return `${min}:${sec}`;
		else 
			return `${hr}:${min}:${sec}`;
	};
	
	const hr_min_sec_to_sec = (input) => {
		let fields = input.split(' ')[0].split(':');
		while (fields.length < 3)
			fields.unshift(0);
		const [hr, min, sec] = fields;
		const retval = 3600*hr + 60*min + 1*sec;
		return retval;						
	};
	
	let msg = e.data;
	switch (msg.action) {
		case "job_complete":
			//always refresh on job completion
			Refresh(document.form);
			break;
		case "job_started":
			//always refresh on job started, unless job manager already reflects 'Running'
			let jobNumber = msg.jobNumber;
			let status = $(`#status_${jobNumber}`).text();
			if (status != 'Running')
				Refresh(document.form);
			break;
		case "status_update":
			//update CPU time on job manager display
			let activeJobs = msg.activeJobInfo;
			for (const jobNumber in activeJobs) {
				const updated_cpu_time = activeJobs[jobNumber];
				const displayed_cpu_time = hr_min_sec_to_sec($(`#cpu_time_${jobNumber}`).text());
				//only update if the displayed CPU time is *less* then the updated value (in case of recent refresh)
				if (displayed_cpu_time < updated_cpu_time) {
					$(`#cpu_time_${jobNumber}`).text(sec_to_hr_min_sec(updated_cpu_time));
					//also ensure Running status -- for batch queues, active jobs may actually
					//transition from Queued to Running at any point!
					$(`#status_${jobNumber}`).text('Running');
				}
			}
			break;
	}
}

//add message event handler, now that function has loaded
addEventListener("message", HandleStatusUpdate);