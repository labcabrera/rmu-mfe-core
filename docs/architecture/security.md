# Security

This document describes how rmu-mfe-core authenticates users, limits what they can do and treats sensitive data. It is intended for developers and security reviewers.

## Overview

The project is a browser application served as static files. It exposes no API and stores nothing on a server. Every protected operation is decided by the API that receives it: what this project hides or disables in the screen is a convenience for the user, not a control.

## Inbound authentication

The container serves public static files and authenticates nobody: the bundle holds no secret and no data.

The user is signed in by the shell, with OpenID Connect against Keycloak, using the Authorization Code flow with PKCE and a public client. The remote does not sign in on its own. It reads the session of the shell through the shared OIDC context.

## Authorization

The APIs decide. The screen follows them in two ways:

| Check | Source | Effect |
| --- | --- | --- |
| Access to an entity | The `access` field the API answers for the signed-in user, or the owner of the entity | Shows or hides the edit, share and delete actions. |
| Administrator | The `groups` claim of the token | Shows the option to mark a realm as generic, which only an administrator may set. |

An operation the user is not allowed to do is rejected by the API with a `403`, which the page shows.

## Outbound credentials

Requests to the RMU APIs carry the access token of the user as a bearer token. When an API answers `401`, the session is renewed silently once and the request is retried. The token is kept by the OIDC client of the shell. This project does not store it.

## Secrets management

Not applicable. The project has no secrets: its runtime configuration is public and is sent to the browser.

## Sensitive data

The application shows the names of the friends a realm is shared with, read from rmu-api-users. The lists keep display preferences in the local storage of the browser, through the shared library: the view chosen for a list (`rmu.view.core.<list>`) and whether its filter panel is shown (`rmu.filters.core.<list>`). They hold no personal data. API responses are cached in memory by React Query and are lost when the page is closed.

## API security profile

Frontend-to-backend: a browser application that calls the APIs with the token of the signed-in user, obtained with Authorization Code and PKCE. No exceptions are recorded.
