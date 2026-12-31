// GET → who is signed in
export const onRequestGet = ({ data }) => Response.json({ email: data.user.email, owner: data.user.owner });
