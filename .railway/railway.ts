// Blew on Railway: one service built from the Dockerfile, with one disk at /data.
// Railway's CLI reads this file. `railway config plan` shows what it would change and
// `railway config apply` makes the change after you confirm. Deploys do not read it.
import {defineRailway, project, service, volume} from 'railway/iac';

export default defineRailway(() => {
  // The database, the media and the key that signs file links live here.
  // The place and size are what Railway gave the disk when it was made (US East, 5 GB). They are written here
  // so a later plan does not try to change them. Growing the size is safe. Shrinking it or moving it is not.
  const data = volume('blew-data', {region: 'iad', sizeMB: 5000});

  const blew = service('blew', {
    // No source here. Connect the GitHub repository in Railway, or run `railway up` from this folder.
    build: {builder: 'DOCKERFILE', dockerfilePath: 'Dockerfile'},
    // A new version goes live only after this page answers.
    healthcheck: '/api/v1/status',
    // Exactly one copy. The database is a file, so two copies would not see each other's work.
    replicas: 1,
    // Never put it to sleep: the worker finishes pictures and clips when nobody is on the site.
    deploy: {sleepApplication: false},
    // One copy of the disk is kept every day, for six days. Railway bills the extra space it takes.
    volumeMounts: {'/data': {...data, backupSchedules: ['DAILY']}},
  });

  return project('blew', {
    // Keys and settings are typed into Railway by the owner. This file never reads, writes or deletes them.
    variables: {managed: false},
    resources: [blew, data],
  });
});
