....you always end up in the same place.

AKA: idempotency

> Idempotence is the property of certain operations in mathematics and computer science whereby they can be applied multiple times without changing the result beyond the initial application. The concept of idempotence arises in a number of places in abstract algebra (in particular, in the theory of projectors and closure operators) and functional programming (in which it is connected to the property of referential transparency).

## What that looks like

When we talk about this in the context of devops we can look at two languages/frameworks:

- Terraform: Setting up infrastructure
- Ansible: Setting up the device (server)

## Why we want this

Back in the long ago dark days scrappy developers used to ssh onto a server and set up everything by hand. Which was fine when you had one server and you had one person handling that server. Now we have larger more technical situations going on and we have checks which need to be carried out by teams of developers, through PRs etc.

We can take the infrastructure code and run it in lower env to check it works, before we push the changes up to production. If something changes or breaks outside of this state we can re-deploy the application and re-set it back to how it was.

The code describes what the system is, not a sequence of steps whose outcome depends on what came before. That makes it easier to reason about and to review.

We can run it as many times as we like and nothing will change, if it fails we simply run it again without worrying about clean up. 

## How we can maintain it

In most cases we can run dry runs to see what will change, what might be deleted or removed. We can run tear down and rebuild schedules in lower env to ensure systems operate as expected when we need to redeploy. 

Testing can be a little tricky, we can possibly run something like LocalStack for AWS to check everything is created as expected, however a sandbox env we build before releasing might make more sense. Code like this is very much proven through integration testing which we can only do directly against a provider.
