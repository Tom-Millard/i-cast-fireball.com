....you always end up in the same place.

AKA: idempotency

> Idempotence is the property of certain operations in mathematics and computer science whereby they can be applied multiple times without changing the result beyond the initial application. The concept of idempotence arises in a number of places in abstract algebra (in particular, in the theory of projectors and closure operators) and functional programming (in which it is connected to the property of referential transparency).
>
> — [Wikipedia: Idempotence](https://en.wikipedia.org/wiki/Idempotence)

## What that looks like

When we talk about this in the context of devops we can look at two languages/frameworks:

- Terraform: Setting up infrastructure
- Ansible: Setting up the device (server)

## Why we want this

Back in the long ago dark days scrappy developers used to ssh onto a server and set up everything by hand. Which was fine when you had one server and you had one person handling that server. Now we have many servers across several environments, and we have checks which need to be carried out by teams of developers, through PRs etc.

We can take the infrastructure code and run it in lower env to check it works, before we push the changes up to production. If something changes or breaks outside of this state we can re-deploy and set everything the code manages back to how it was. Anything created by hand outside the code, or data such as a database's contents, won't be put back.

The idea is that no matter how often you run the code everything will be as you expect it to be. You won't accidentally end up making a resource over and over again with each run. All it will do is ensure the resource is set up as expected and has not drifted from the original specification. This is useful if an outside entity decides to change something.

## How we can maintain it

In most cases we can run dry runs to see what will change, what might be deleted or removed. We can run tear down and rebuild schedules in lower env to ensure systems operate as expected when we need to redeploy. 

Testing can be a little tricky, we can possibly run something like LocalStack for AWS to check everything is created as expected, however a sandbox env we build before releasing might make more sense. Code like this is still best proven through integration testing directly against a provider. 

(Terraform can test some of its own code though: `terraform test` (since v1.6) runs tests written in HCL, can check a plan without creating anything, and mock providers (since v1.7) let you test modules without a real provider at all.)
