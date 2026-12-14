Moving data from production into UAT or another lower environment allows you to work on bugs with data which actually represents production. Unexpected logic bugs which show up with new data are not unusual, however fixing these issues without production data to work on can be difficult.

It's also a nice thing to see your release running with actual data before it makes it into production. This will help QA to diagnose anything out of place.

A common pattern I see is lower testing environments running masked production values. I will discuss why this is not always the best solution in another post.

# Things to consider

We are dealing with PII (Personally Identifiable Information) in most cases. Having this data leak or leaving it on a disc or in an S3 bucket somewhere is asking for trouble. 

UAT (future release) may have migrations which are not yet in production. Meaning the two systems are not in alignment. This is something you can test, along with how it might affect a release into production, allowing you to program around this change.

# How are we going to do this

## Things we need

- A read only MySQL user for production (we do not want the process accidentally running the wrong way round)
- Lower environments need a user which can truncate and import large data dumps
- Somewhere to run it - AWS, Azure, a server in the office, Raspberry Pi, etc
- Something which can mask data
  - Something which can make masked data match its actual subject, for example a user's first and last name - also known as fake data.
- A dry run solution so we can see what's going to happen

## The process

We need to pipe the dump data straight into a process to mask the data, then gzip the entire thing. Save the data and upload it somewhere so it can then be imported into the lower env.

By running it only in memory we never write any PII straight to disc. We also do not want to pump out any logs on failure which might expose this information. For example: "We failed on row x in table y, with this information: `<user_email>`."

Wherever it is saved the final process should be to remove this dump.

## Example

`MySQL -> pipe -> myanon -> gzip -> db_<datetime>.sql.gz -> upload -> import lower MySQL`

- https://github.com/ppomes/myanon

## More things to consider

- [trap](https://tldp.org/LDP/Bash-Beginners-Guide/html/sect_12_02.html)
- Validation, validate that the production user is actually just a read only user. Check and validate that environment is set up correctly before executing the script.
- Report the state of the job somewhere, maybe Slack
- If possible use fixtures and allow data to be consistently mapped across tables
- You might want to ignore large tables which have no value
