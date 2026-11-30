export function actorMiddleware(req, res, next) {
  const roleHeader = req.headers['x-user-role'];
  const nameHeader = req.headers['x-user-name'];

  req.actor = {
    role: (roleHeader || 'COMMANDER').toUpperCase(),
    name: nameHeader || 'Ops Commander',
  };

  next();
}

export default actorMiddleware;
